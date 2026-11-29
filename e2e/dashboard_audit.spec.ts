import { test, expect } from '@playwright/test';

test.describe('Dashboard Runtime Stability Audit', () => {
  test('Audit desktop layout, all 8 widgets, network, and console', async ({ page }) => {
    const consoleLogs: Array<{ type: string; text: string }> = [];
    const failedRequests: Array<{ url: string; status: number | null; errorText?: string }> = [];

    page.on('console', msg => {
      consoleLogs.push({ type: msg.type(), text: msg.text() });
    });

    page.on('pageerror', err => {
      consoleLogs.push({ type: 'pageerror', text: err.message });
    });

    page.on('response', resp => {
      if (resp.status() >= 400) {
        failedRequests.push({ url: resp.url(), status: resp.status() });
      }
    });

    page.on('requestfailed', req => {
      failedRequests.push({ url: req.url(), status: null, errorText: req.failure()?.errorText });
    });

    // 1. Sign In
    await page.goto('/login');
    await page.click('button:has-text("Company Admin")');
    await page.waitForURL('**/app/dashboard', { timeout: 15000 });
    await expect(page).toHaveURL(/\/app\/dashboard/);

    // 2. Wait for full render (out of skeleton)
    await expect(page.locator('h1:has-text("Dashboard")')).toBeVisible({ timeout: 15000 });
    await page.waitForTimeout(1000); // Allow recharts & widgets to settle

    // --- WIDGET 1: Page Header & Refresh Action ---
    const refreshBtn = page.locator('button:has-text("Refresh")');
    await expect(refreshBtn).toBeVisible();

    // --- WIDGET 2: OverviewCards (5 metric cards) ---
    const metricCards = page.locator('.card-metric');
    const metricCount = await metricCards.count();
    console.log(`[AUDIT] OverviewCards count: ${metricCount}`);
    expect(metricCount).toBe(5);

    const labels = await metricCards.locator('p.text-xs').allInnerTexts();
    console.log('[AUDIT] Metric Card Labels:', labels);
    expect(labels).toEqual([
      'Total Revenue',
      'Net Profit',
      'Total Orders',
      'Pending Orders',
      'Low Stock Items'
    ]);

    const values = await metricCards.locator('p.text-2xl').allInnerTexts();
    console.log('[AUDIT] Metric Card Values:', values);

    // --- WIDGET 3: FinancialChart ---
    const financialCard = page.locator('h3:has-text("Financial Overview")').locator('xpath=ancestor::div[contains(@class, "card")]').first();
    await expect(financialCard).toBeVisible();
    const financialTitle = await financialCard.locator('h3').innerText();
    const financialSubtitle = await financialCard.locator('p.text-\\[11px\\]').first().innerText();
    console.log('[AUDIT] FinancialChart Header:', { financialTitle, financialSubtitle });

    // --- WIDGET 4: ProductionChart ---
    const productionCard = page.locator('h3:has-text("Production Output")').locator('xpath=ancestor::div[contains(@class, "card")]').first();
    await expect(productionCard).toBeVisible();
    const prodTitle = await productionCard.locator('h3').innerText();
    console.log('[AUDIT] ProductionChart Header:', prodTitle);

    // --- WIDGET 5: ActivityList ---
    const activityCard = page.locator('h3:has-text("Recent Activities")').locator('xpath=ancestor::div[contains(@class, "card")]').first();
    await expect(activityCard).toBeVisible();
    const activityCount = await activityCard.locator('.py-3').count();
    console.log(`[AUDIT] ActivityList items rendered: ${activityCount}`);

    // --- WIDGET 6: AttendanceWidget (Attendance Desk) ---
    const attendanceCard = page.locator('h3:has-text("Attendance Desk")').locator('xpath=ancestor::div[contains(@class, "card")]').first();
    await expect(attendanceCard).toBeVisible();
    const attendanceText = await attendanceCard.innerText();
    console.log('[AUDIT] Attendance Desk Content:\n', attendanceText);

    // --- WIDGET 7: AiInsights ---
    const aiCard = page.locator('h3:has-text("AI Insights")').locator('xpath=ancestor::div[contains(@class, "card")]').first();
    await expect(aiCard).toBeVisible();
    const aiText = await aiCard.innerText();
    console.log('[AUDIT] AI Insights Content:\n', aiText);

    // --- WIDGET 8: MachineStatus ---
    const machineCard = page.locator('h3:has-text("Machine Status")').locator('xpath=ancestor::div[contains(@class, "card")]').first();
    await expect(machineCard).toBeVisible();
    const machineText = await machineCard.innerText();
    console.log('[AUDIT] Machine Status Content:\n', machineText);

    // --- WIDGET 9: OperationsHealth ---
    const healthCard = page.locator('p:has-text("Operations Health")').locator('xpath=ancestor::div[contains(@class, "card")]').first();
    await expect(healthCard).toBeVisible();
    const healthText = await healthCard.innerText();
    console.log('[AUDIT] Operations Health Content:\n', healthText);

    // Test Refresh Trigger
    await refreshBtn.click();
    await page.waitForTimeout(800);
    await expect(attendanceCard).toBeVisible();

    // Check desktop overflow
    const desktopOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth;
    });
    console.log('[AUDIT] Desktop Horizontal Overflow:', desktopOverflow);
    expect(desktopOverflow).toBe(false);

    // Filter serious console errors
    const errors = consoleLogs.filter(log => log.type === 'error' || log.type === 'pageerror');
    console.log('[AUDIT] Console Errors:', errors);
    console.log('[AUDIT] Failed Requests:', failedRequests);

    expect(errors.filter(e => !e.text.includes('Download the React DevTools'))).toEqual([]);
    expect(failedRequests).toEqual([]);
  });

  test('Audit mobile layout (390x844)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/login');
    await page.click('button:has-text("Company Admin")');
    await page.waitForURL('**/app/dashboard', { timeout: 15000 });

    await expect(page.locator('h1:has-text("Dashboard")')).toBeVisible({ timeout: 15000 });

    // Check mobile horizontal overflow
    const mobileOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth;
    });
    console.log('[AUDIT] Mobile (390px) Horizontal Overflow:', mobileOverflow);
    expect(mobileOverflow).toBe(false);

    // Confirm cards stack cleanly
    const metricCards = page.locator('.card-metric');
    await expect(metricCards.first()).toBeVisible();
    const attendanceCard = page.locator('h3:has-text("Attendance Desk")');
    await expect(attendanceCard).toBeVisible();
  });
});
