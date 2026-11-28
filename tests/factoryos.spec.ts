import { test, expect } from '@playwright/test';
import { PrismaClient } from '@prisma/client';
import { rm } from 'node:fs/promises';
import path from 'node:path';

test.use({ baseURL: 'http://127.0.0.1:3000' });

const testDb = new PrismaClient();
const markedAttendanceIds = new Set<string>();
const attendanceResponseReads: Promise<void>[] = [];
const createdCandidateIds = new Set<string>();
const createdCandidateDocumentIds = new Set<string>();

function uniqueHistoricalDate() {
  const dayOffset = (Date.now() + Math.floor(Math.random() * 1_000_000)) % 3650;
  return new Date(Date.UTC(2000, 0, 1 + dayOffset)).toISOString().slice(0, 10);
}

function trackAttendanceWrites(page: import('@playwright/test').Page) {
  page.on('response', (response) => {
    if (response.url().includes('/api/v1/attendance') && response.request().method() === 'POST') {
      attendanceResponseReads.push(
        response.json().then((data: { attendance?: { id?: string } }) => {
          if (data.attendance?.id) markedAttendanceIds.add(data.attendance.id);
        }).catch(() => undefined),
      );
    }
  });
}

test.afterEach(async () => {
  await Promise.all(attendanceResponseReads);
  attendanceResponseReads.length = 0;
  const ids = [...markedAttendanceIds];
  markedAttendanceIds.clear();
  if (ids.length > 0) {
    await testDb.$transaction([
      testDb.auditLog.deleteMany({
        where: { entity: 'Attendance', action: 'Mark Attendance', entityId: { in: ids } },
      }),
      testDb.attendance.deleteMany({ where: { id: { in: ids } } }),
    ]);
  }

  const candidateIds = [...createdCandidateIds];
  createdCandidateIds.clear();
  if (candidateIds.length > 0) {
    const documents = await testDb.candidateDocument.findMany({
      where: { candidateId: { in: candidateIds } },
      select: { id: true, storageKey: true },
    });
    for (const document of documents) {
      if (/^[0-9a-f-]{36}\.pdf$/i.test(document.storageKey)) {
        const documentRoot = process.env.CANDIDATE_DOCUMENTS_DIR || path.join(process.cwd(), 'private', 'candidate-documents');
        await rm(path.join(documentRoot, document.storageKey), { force: true });
      }
    }
    const documentIds = [...new Set([...createdCandidateDocumentIds, ...documents.map(document => document.id)])];
    createdCandidateDocumentIds.clear();
    await testDb.$transaction([
      testDb.auditLog.deleteMany({ where: { entity: 'CandidateDocument', entityId: { in: documentIds } } }),
      testDb.candidateDocument.deleteMany({ where: { id: { in: documentIds } } }),
      testDb.candidate.deleteMany({ where: { id: { in: candidateIds } } }),
    ]);
  }
});

test.afterAll(async () => {
  await testDb.$disconnect();
});

test('public homepage shows company details and all supplied carousel images', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Maa Mahamaya Industries Pvt Ltd' }).first()).toBeVisible();
  await expect(page.getByText('Steel Products Manufacturers & Suppliers').first()).toBeVisible();
  await expect(page.getByText('L Kota (Mandal), R.G Peta (Village), L Kota, Vizianagaram, Andhra Pradesh, India - 535161').first()).toBeVisible();

  const slides = [
    { image: '/images/maa-mahamaya/plant-aerial-overview.png', title: 'Maa Mahamaya Industries Pvt Ltd' },
    { image: 'https://static.wixstatic.com/media/889c9d_6f00345676204d179ea5355ce6c309fb~mv2.jpg/v1/fill/w_960,h_540,al_c/889c9d_6f00345676204d179ea5355ce6c309fb~mv2.jpg', title: 'Aerial View of the Plant' },
    { image: 'https://static.wixstatic.com/media/889c9d_2b4ccdaaa2d04bba9c0ab97316a8ecb0~mv2.jpg/v1/fill/w_960,h_540,al_c,q_85,enc_avif,quality_auto/889c9d_2b4ccdaaa2d04bba9c0ab97316a8ecb0~mv2.jpg', title: 'Steel Product Range' },
    { image: 'https://static.wixstatic.com/media/4ff469_dacfa82ed4994cdca98bb9785f3351ea~mv2.png/v1/fill/w_980,h_653,al_c,q_90,usm_0.66_1.00_0.01,enc_avif,quality_auto/4ff469_dacfa82ed4994cdca98bb9785f3351ea~mv2.png', title: 'Steel Products at the Works' },
    { image: 'https://static.wixstatic.com/media/889c9d_b25f25dcc6fc4e68979df5b5457eac60~mv2.jpg/v1/fill/w_960,h_540,al_c,q_85,enc_avif,quality_auto/Screenshot%20(142).jpg', title: 'Steel Processing' },
    { image: '/images/maa-mahamaya/plant-aerial-rolling-mill.png', title: 'Aerial View of the Works' },
    { image: '/images/maa-mahamaya/hot-steel-processing.png', title: 'Hot Steel Processing' },
    { image: '/images/maa-mahamaya/steel-product-bundle.png', title: 'Steel Products' },
  ];
  for (const [index, slide] of slides.entries()) {
    await page.getByRole('button', { name: `Go to slide ${index + 1}` }).click();
    const activeImage = page.locator('[data-slide-active="true"] img');
    await expect(activeImage).toHaveAttribute('alt', slide.title);
    await expect.poll(
      () => activeImage.evaluate((image) => (image as HTMLImageElement).naturalWidth),
      { timeout: 15_000 },
    ).toBeGreaterThan(0);
  }
  await expect(page.getByRole('button', { name: /^Go to slide / })).toHaveCount(8);

  await page.getByRole('button', { name: 'Go to slide 1' }).click();
  await expect(page.locator('[data-slide-active="true"] img')).toHaveAttribute('alt', 'Aerial View of the Plant', { timeout: 5_000 });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Go to slide 1' }).click();
  const mobileImage = page.locator('[data-slide-active="true"] img');
  await expect(mobileImage).toHaveAttribute('alt', 'Maa Mahamaya Industries Pvt Ltd');
  expect(await mobileImage.evaluate((image) => image.getBoundingClientRect().width)).toBe(390);
});

test('desktop navigation headings stay on one line and within the viewport', async ({ page }) => {
  const expectedLinks = ['About', 'Products', 'Plant', 'Machines', 'Product Details', 'Platform', 'Updates', 'Contact'];

  for (const width of [1440, 1280, 1024]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    const navigation = page.getByRole('navigation', { name: 'Main navigation' });
    await expect(navigation).toBeVisible();
    for (const label of expectedLinks) {
      await expect(navigation.getByRole('link', { name: label, exact: true })).toBeVisible();
    }

    const layout = await navigation.locator('a').evaluateAll((links) =>
      links.map((link) => {
        const bounds = link.getBoundingClientRect();
        return { height: bounds.height, right: bounds.right };
      }),
    );
    expect(layout.every(({ height, right }) => height <= 20 && right <= width)).toBe(true);
  }
});

test('company admin login and dashboard', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Enterprise Console Sign In' })).toBeVisible();
  const loginResponse = page.waitForResponse(response => response.url().includes('/api/v1/auth') && response.request().method() === 'POST');
  await page.getByRole('button', { name: /Company Admin/i }).click();
  const response = await loginResponse;
  expect(response.status()).toBe(200);
  await expect(page).toHaveURL(/\/app\/dashboard/);
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
});

test('notification alerts are clear and View actions open the related modules', async ({ page }) => {
  const dialogs: string[] = [];
  page.on('dialog', async dialog => {
    dialogs.push(dialog.message());
    await dialog.dismiss();
  });
  await page.route('**/api/v1/dashboard*', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      metrics: { todaySales: 0, monthlySales: 0, revenue: 0, expenses: 0, netProfit: 0, cashFlow: 0, inventoryValue: 0, healthScore: 0 },
      production: { pending: 0, active: 0, completed: 0 },
      machines: { active: 1, maintenance: 1, offline: 0 },
      lowStock: [{
        id: 'synthetic-tubing',
        name: 'Synthetic Steel Tubing',
        currentStock: 950,
        minStock: 1200,
        unit: 'kg',
      }],
      recentLogs: [],
      aiRecommendations: [],
      financialData: [],
      productionData: [],
    }),
  }));
  await page.goto('/login');
  await page.getByRole('button', { name: /Company Admin/i }).click();
  await expect(page).toHaveURL(/\/app\/dashboard/);

  await page.getByRole('button', { name: /Notifications/ }).click();
  const notifications = page.getByRole('dialog', { name: 'Notifications' });
  await expect(notifications.getByText('Synthetic Steel Tubing: 950 kg available; reorder level is 1200 kg (250 kg below threshold).', { exact: false })).toBeVisible();
  await expect(notifications.getByText('1 machine is marked for maintenance.', { exact: false })).toBeVisible();
  await expect(notifications.getByRole('button', { name: 'View inventory' })).toBeVisible();
  await expect(notifications.getByRole('button', { name: 'View machinery' })).toBeVisible();
  expect(dialogs).toEqual([]);

  await notifications.getByRole('button', { name: 'View inventory' }).click();
  await expect(page).toHaveURL(/\/app\/inventory$/);
  await page.goto('/app/dashboard');
  await page.getByRole('button', { name: /Notifications/ }).click();
  await page.getByRole('dialog', { name: 'Notifications' }).getByRole('button', { name: 'View machinery' }).click();
  await expect(page).toHaveURL(/\/app\/machines$/);
});

test('employee role redirect', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: /Employee/i }).click();
  await expect(page).toHaveURL(/\/app\/portal/);
});

test('employee directory handles employees without attendance records', async ({ page }) => {
  const pageErrors: Error[] = [];
  page.on('pageerror', error => pageErrors.push(error));
  await page.route('**/api/v1/employees', async route => {
    if (route.request().method() === 'GET') {
      await route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify([{
          id: 'employee-without-attendance',
          name: 'Synthetic Employee',
          email: 'synthetic@example.test',
          phone: null,
          department: 'Production',
          role: 'Operator',
          salary: 0,
        }]),
      });
      return;
    }
    await route.continue();
  });

  await page.goto('/login');
  await page.getByRole('button', { name: /Company Admin/i }).click();
  await expect(page).toHaveURL(/\/app\/dashboard/);
  await page.goto('/app/employees');

  await expect(page.getByText('Synthetic Employee')).toBeVisible();
  await expect(page.getByText('Not marked')).toBeVisible();
  expect(pageErrors).toHaveLength(0);
});

test('employee directory renders live employee records without runtime errors', async ({ page }) => {
  const pageErrors: Error[] = [];
  page.on('pageerror', error => pageErrors.push(error));

  await page.goto('/login');
  await page.getByRole('button', { name: /Company Admin/i }).click();
  await expect(page).toHaveURL(/\/app\/dashboard/);
  await page.goto('/app/employees');

  await expect(page.getByRole('heading', { name: 'Employee Management' })).toBeVisible();
  await expect(page.getByText('Total Staff', { exact: true })).toBeVisible();
  await expect(page.locator('tbody tr').first()).toBeVisible();
  expect(pageErrors).toHaveLength(0);
});

test('employee quick mark saves attendance through the attendance API', async ({ page }) => {
  const pageErrors: Error[] = [];
  page.on('pageerror', error => pageErrors.push(error));
  trackAttendanceWrites(page);

  await page.goto('/login');
  await page.getByRole('button', { name: /HR Admin/i }).click();
  await expect(page).toHaveURL(/\/app\/hrms/);
  await page.goto('/app/employees');

  const dateInput = page.locator('input[type="date"]');
  await dateInput.fill(uniqueHistoricalDate());
  const row = page.locator('tbody tr').first();
  const responsePromise = page.waitForResponse(response =>
    response.url().includes('/api/v1/attendance') && response.request().method() === 'POST',
  );
  await row.getByRole('button', { name: 'Late', exact: true }).click();
  const response = await responsePromise;

  expect(response.status()).toBe(200);
  await expect(row.locator('td').nth(4).getByText('Late', { exact: true })).toBeVisible();
  await expect(page.getByRole('status')).toContainText('Attendance marked late.');
  expect(pageErrors).toHaveLength(0);
});

test('mark all present persists attendance for unmarked employees', async ({ page }) => {
  trackAttendanceWrites(page);
  await page.goto('/login');
  await page.getByRole('button', { name: /HR Admin/i }).click();
  await expect(page).toHaveURL(/\/app\/hrms/);
  await page.goto('/app/employees');

  const dateInput = page.locator('input[type="date"]');
  const testDate = uniqueHistoricalDate();
  await dateInput.fill(testDate);
  await expect(page.getByText('Not marked').first()).toBeVisible();

  const attendanceRequest = page.waitForResponse(response =>
    response.url().includes('/api/v1/attendance') && response.request().method() === 'POST',
  );
  await page.getByRole('button', { name: /Mark All Present/i }).click();
  expect((await attendanceRequest).status()).toBe(200);

  await expect(page.getByText('Not marked')).toHaveCount(0);
  await expect(page.getByRole('status')).toContainText(/Marked \d+ employee\(s\) present\./);
});

test('HR sidebar links open the requested HRMS sections', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: /HR Admin/i }).click();
  await expect(page).toHaveURL(/\/app\/hrms/);

  await page.getByRole('link', { name: 'Recruitment Pipeline' }).click();
  await expect(page).toHaveURL(/\/app\/hrms#recruitment$/);
  await expect(page.getByRole('heading', { name: 'Published Job Openings' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Recruitment Pipeline' })).toHaveClass(/bg-indigo-600/);

  await page.getByRole('link', { name: 'Candidates & Resumes' }).click();
  await expect(page).toHaveURL(/\/app\/hrms#candidates$/);
  await expect(page.getByRole('heading', { name: 'Candidate Directory & Documents' })).toBeVisible();

  await page.getByRole('link', { name: 'Leave Approvals' }).click();
  await expect(page).toHaveURL(/\/app\/hrms#leaves$/);
  await expect(page.getByRole('heading', { name: 'Pending Leave Applications' })).toBeVisible();

  await page.getByRole('link', { name: 'Payroll Processing' }).click();
  await expect(page).toHaveURL(/\/app\/hrms#payroll$/);
  await expect(page.getByRole('heading', { name: 'Monthly Enterprise Payroll Generator' })).toBeVisible();

  await page.getByRole('link', { name: 'Attendance Oversight' }).click();
  await expect(page).toHaveURL(/\/app\/hrms#attendance$/);
  await expect(page.getByRole('heading', { name: /Plant Attendance History/ })).toBeVisible();
  const historyRequest = page.waitForResponse(response =>
    response.url().includes('/api/v1/attendance?departmentView=true&month=1&year='),
  );
  await page.getByRole('combobox', { name: 'Attendance month' }).selectOption('1');
  expect((await historyRequest).status()).toBe(200);

  await page.getByRole('link', { name: 'Employee Directory' }).click();
  await expect(page).toHaveURL(/\/app\/employees$/);
  await expect(page.getByRole('heading', { name: 'Employee Management' })).toBeVisible();
});

test('HR can open candidate profiles and privately upload/view documents; employees are denied', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/login');
  await page.getByRole('button', { name: /HR Admin/i }).click();
  await expect(page).toHaveURL(/\/app\/hrms/);
  await page.getByRole('link', { name: 'Candidates & Resumes' }).click();

  const candidateResponse = await page.evaluate(async () => {
    const response = await fetch('/api/v1/recruitment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'addCandidate',
        fullName: 'Synthetic Resume Test Candidate',
        email: 'synthetic-resume-test@example.test',
        phone: '+910000000000',
        currentCompany: 'Synthetic Test Employer',
        currentDesignation: 'Test Applicant',
        experienceYears: 2,
      }),
    });
    return { status: response.status, data: await response.json() };
  });
  expect(candidateResponse.status).toBe(200);
  const candidateId = candidateResponse.data.candidate.id as string;
  createdCandidateIds.add(candidateId);
  await page.reload();
  await page.getByRole('searchbox', { name: 'Search candidates' }).fill('Synthetic Resume Test Candidate');
  await expect(page.getByText('Synthetic Resume Test Candidate')).toBeVisible();
  await page.getByRole('button', { name: 'View Details' }).click();
  const candidateDialog = page.getByRole('dialog', { name: /Synthetic Resume Test Candidate/ });
  await expect(candidateDialog.getByText('synthetic-resume-test@example.test')).toBeVisible();
  await expect(candidateDialog.getByText('No resume or supporting documents uploaded for this candidate.')).toBeVisible();

  const uploadResponse = await page.evaluate(async (id) => {
    const formData = new FormData();
    const pdf = new File([new Uint8Array([37, 80, 68, 70, 45, 49, 46, 52, 10, 37, 83, 121, 110, 116, 104, 101, 116, 105, 99, 10, 37, 37, 69, 79, 70])], 'synthetic-resume.pdf', {
      type: 'application/pdf',
    });
    formData.set('file', pdf);
    formData.set('documentType', 'Resume');
    const response = await fetch(`/api/v1/recruitment/${id}/documents`, { method: 'POST', body: formData });
    return { status: response.status, data: await response.json() };
  }, candidateId);
  expect(uploadResponse.status).toBe(201);
  const documentId = uploadResponse.data.document.id as string;
  createdCandidateDocumentIds.add(documentId);

  const documentResponse = await page.evaluate(async (id) => {
    const response = await fetch(`/api/v1/recruitment/documents/${id}`);
    return {
      status: response.status,
      contentType: response.headers.get('content-type'),
      cacheControl: response.headers.get('cache-control'),
      contentDisposition: response.headers.get('content-disposition'),
      bytes: new Uint8Array(await response.arrayBuffer()).slice(0, 5).join(','),
    };
  }, documentId);
  expect(documentResponse).toMatchObject({
    status: 200,
    contentType: 'application/pdf',
    cacheControl: 'private, no-store, max-age=0',
    bytes: '37,80,68,70,45',
  });
  expect(documentResponse.contentDisposition).toContain('inline');

  await page.reload();
  await page.getByRole('searchbox', { name: 'Search candidates' }).fill('Synthetic Resume Test Candidate');
  await page.getByRole('button', { name: 'View Details' }).click();
  await expect(page.getByText('synthetic-resume.pdf')).toBeVisible();
  await expect(page.getByRole('link', { name: 'View', exact: true })).toHaveAttribute(
    'href',
    `/api/v1/recruitment/documents/${documentId}`,
  );
  await expect(page.getByRole('link', { name: 'Download', exact: true })).toHaveAttribute(
    'href',
    `/api/v1/recruitment/documents/${documentId}?download=1`,
  );

  await page.evaluate(() => fetch('/api/v1/auth', { method: 'DELETE' }));
  await page.goto('/login');
  await page.getByRole('button', { name: /Employee/i }).click();
  await expect(page).toHaveURL(/\/app\/portal/);
  const denied = await page.evaluate(async (id) => {
    const formData = new FormData();
    formData.set('documentType', 'Resume');
    const [recruitment, document, upload] = await Promise.all([
      fetch('/api/v1/recruitment'),
      fetch(`/api/v1/recruitment/documents/${id}`),
      fetch(`/api/v1/recruitment/${id}/documents`, { method: 'POST', body: formData }),
    ]);
    return { recruitment: recruitment.status, document: document.status, upload: upload.status };
  }, documentId);
  expect(denied).toEqual({ recruitment: 403, document: 403, upload: 403 });
});

test('manager sidebar link opens the requested desk tab', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: /Dept Manager/i }).click();
  await expect(page).toHaveURL(/\/app\/manager/);

  await page.getByRole('link', { name: 'Department Team' }).click();
  await expect(page).toHaveURL(/\/app\/manager#team$/);
  await expect(page.getByRole('heading', { name: 'Assigned Department Personnel' })).toBeVisible();

  await page.getByRole('link', { name: 'Attendance History' }).click();
  await expect(page).toHaveURL(/\/app\/manager#attendance$/);
  await expect(page.getByRole('heading', { name: /Department Attendance/ })).toBeVisible();
  const historyRequest = page.waitForResponse(response =>
    response.url().includes('/api/v1/attendance?departmentView=true&month=1&year='),
  );
  await page.getByRole('combobox', { name: 'Attendance month' }).selectOption('1');
  expect((await historyRequest).status()).toBe(200);
  const payrollStatus = await page.evaluate(async () => (await fetch('/api/v1/payroll')).status);
  expect(payrollStatus).toBe(403);
});

test('supervisor sidebar link opens the requested desk tab', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: /Supervisor/i }).click();
  await expect(page).toHaveURL(/\/app\/supervisor/);

  await page.getByRole('link', { name: 'Safety Incident Logger' }).click();
  await expect(page).toHaveURL(/\/app\/supervisor#safety$/);
  await expect(page.getByRole('heading', { name: 'Log Near-Miss or Shopfloor Hazard' })).toBeVisible();

  await page.getByRole('link', { name: 'Team Shift Log' }).click();
  await expect(page).toHaveURL(/\/app\/supervisor#attendance$/);
  await expect(page.getByRole('heading', { name: /Shift Crew Attendance/ })).toBeVisible();
  const historyRequest = page.waitForResponse(response =>
    response.url().includes('/api/v1/attendance?departmentView=true&month=1&year='),
  );
  await page.getByRole('combobox', { name: 'Attendance month' }).selectOption('1');
  expect((await historyRequest).status()).toBe(200);
});

test('HR payslip print action opens a printable single-slip document', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.addInitScript(() => {
    window.print = () => undefined;
  });
  await page.route('**/api/v1/payroll*', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      periods: [{ id: 'synthetic-period', month: 1, year: 2025, totalGross: 10000, totalDeductions: 1000, totalNet: 9000, status: 'Paid' }],
      payslips: [{
        id: 'synthetic-slip',
        month: 1,
        year: 2025,
        basicSalary: 7000,
        hra: 1000,
        conveyanceAllowance: 500,
        medicalAllowance: 500,
        specialAllowance: 500,
        overtimePay: 0,
        incentives: 0,
        bonus: 500,
        grossEarnings: 10000,
        pfDeduction: 500,
        esiDeduction: 100,
        professionalTax: 200,
        tdsDeduction: 100,
        otherDeductions: 100,
        totalDeductions: 1000,
        netSalary: 9000,
        paymentStatus: 'Paid',
        employee: {
          fullName: 'Synthetic Demo Employee',
          employeeCode: 'DEMO-001',
          dept: { name: 'Demonstration' },
          designation: { title: 'Demo Role' },
        },
      }],
    }),
  }));
  await page.goto('/login');
  await page.getByRole('button', { name: /HR Admin/i }).click();
  await expect(page).toHaveURL(/\/app\/hrms/);
  await page.getByRole('link', { name: 'Payroll Processing' }).click();
  const viewPayslipsButton = page.getByRole('button', { name: 'View Payslips' });
  await viewPayslipsButton.click();
  await expect(page.getByText('Monthly Employee Payslips')).toBeVisible();

  const popupPromise = page.waitForEvent('popup');
  const printButton = page.getByRole('button', { name: 'Print payslip for Synthetic Demo Employee' });
  await printButton.click();
  const printPage = await popupPromise;
  await expect(printPage).toHaveTitle(/DEMO-001/);
  await expect(printPage.getByRole('heading', { name: 'FactoryOS Salary Statement' })).toBeVisible();
  await expect(printPage.getByText('Synthetic Demo Employee')).toBeVisible();
});

test('employee can view and print a payslip from their own history archive', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.addInitScript(() => {
    window.print = () => undefined;
  });
  await page.route('**/api/v1/payroll*', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      payslips: [{
        id: 'employee-demo-slip',
        month: 1,
        year: 2025,
        basicSalary: 7000,
        hra: 1000,
        conveyanceAllowance: 500,
        medicalAllowance: 500,
        specialAllowance: 500,
        overtimePay: 0,
        incentives: 0,
        bonus: 500,
        grossEarnings: 10000,
        pfDeduction: 500,
        esiDeduction: 100,
        professionalTax: 200,
        tdsDeduction: 100,
        otherDeductions: 100,
        totalDeductions: 1000,
        netSalary: 9000,
        paymentStatus: 'Paid',
        employee: {
          fullName: 'Synthetic Employee',
          employeeCode: 'EMP-DEMO',
          dept: { name: 'Demonstration' },
          designation: { title: 'Demo Role' },
        },
      }],
    }),
  }));
  await page.goto('/login');
  await page.getByRole('button', { name: /Employee/i }).click();
  await expect(page).toHaveURL(/\/app\/portal/);
  const attendanceHistoryRequest = page.waitForResponse(response =>
    response.url().includes('/api/v1/attendance?month=1&year='),
  );
  await page.getByRole('combobox', { name: 'Attendance month' }).selectOption('1');
  expect((await attendanceHistoryRequest).status()).toBe(200);
  await page.getByRole('link', { name: 'Salary & Payslips' }).click();
  await expect(page.getByRole('heading', { name: 'Payslip Archive & Statements' })).toBeVisible();
  await expect(page.getByText('Jan 2025')).toBeVisible();

  await page.getByRole('button', { name: 'View Payslip', exact: true }).click();
  const popupPromise = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Print / Save PDF' }).click();
  const printPage = await popupPromise;
  await expect(printPage).toHaveTitle(/Salary statement/);
  await expect(printPage.getByRole('heading', { name: 'FactoryOS Salary Statement' })).toBeVisible();
  await expect(printPage.getByText('Net salary: Rs. 9,000')).toBeVisible();
});

test('employee role cannot mark attendance for other employees', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: /Employee/i }).click();
  await expect(page).toHaveURL(/\/app\/portal/);

  const result = await page.evaluate(async () => {
    const response = await fetch('/api/v1/attendance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'markAttendance',
        employeeId: 'another-company-employee',
        status: 'Present',
        date: '2026-11-28',
      }),
    });
    return { status: response.status, body: await response.json() };
  });

  expect(result.status).toBe(403);
  expect(result.body.error).toContain('not allowed');
});

test('department manager desk renders production response without runtime errors', async ({ page }) => {
  const pageErrors: Error[] = [];
  page.on('pageerror', error => pageErrors.push(error));

  await page.goto('/login');
  await page.getByRole('button', { name: /Dept Manager/i }).click();
  await expect(page).toHaveURL(/\/app\/manager/);
  await expect(page.getByRole('heading', { name: 'Department Manager Desk' })).toBeVisible();
  await expect(page.getByText('Active Production', { exact: true })).toBeVisible();
  expect(pageErrors).toHaveLength(0);
});

test('supervisor desk renders production response without runtime errors', async ({ page }) => {
  const pageErrors: Error[] = [];
  page.on('pageerror', error => pageErrors.push(error));

  await page.goto('/login');
  await page.getByRole('button', { name: /Supervisor/i }).click();
  await expect(page).toHaveURL(/\/app\/supervisor/);
  await expect(page.getByRole('heading', { name: 'Shopfloor Supervisor Desk' })).toBeVisible();
  await expect(page.getByText('Live Production Work Orders')).toBeVisible();
  expect(pageErrors).toHaveLength(0);
});

test('mobile homepage navigation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Employee Portal', exact: true })).toBeVisible();
});

test('forgot password and reset routes', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('link', { name: 'Forgot password?' }).click();
  await expect(page).toHaveURL(/\/forgot-password/);
  await expect(page.getByRole('heading', { name: 'Forgot password' })).toBeVisible();
  await page.goto('/reset-password?token=synthetic-invalid-token');
  await expect(page.getByRole('heading', { name: 'Set a new password' })).toBeVisible();
});
