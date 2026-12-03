import { test, expect } from '@playwright/test';

test.describe('FactoryOS HRMS Lifecycle, Digital ID, Document Vault & Geofence UI', () => {
  test('Employee Portal renders Digital ID Card with QR, Documents Vault, and Joining Date Experience', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await page.goto('/login');
    await page.click('button:has-text("Employee")');
    await page.waitForURL('**/app/portal', { timeout: 15000 });

    // Switch to Digital ID Card tab
    await page.click('button:has-text("Digital ID Card")');
    const idCard = page.getByTestId('digital-id-card');
    await expect(idCard).toBeVisible({ timeout: 10000 });
    await expect(idCard).toContainText('MMA-EMP');
    await expect(idCard.locator('img[alt*="QR Verification"]')).toBeVisible({ timeout: 10000 });

    // Switch to Documents tab
    await page.click('button:has-text("Documents")');
    await expect(page.locator('text=Stored Vault Documents')).toBeVisible({ timeout: 10000 });

    // Switch to Profile & Records tab and confirm Joining Date + Calculated Service Experience
    await page.click('button:has-text("Profile & Records")');
    await expect(page.locator('text=Joining Date:')).toBeVisible();
    await expect(page.locator('text=Calculated Service Experience:')).toBeVisible();

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    expect(overflow).toBe(false);
    expect(consoleErrors.filter((e) => !e.includes('Download the React DevTools'))).toEqual([]);
  });

  test('HR Admin can open Employee Directory, inspect Profile tabs, and test Public QR Verification page', async ({ page }) => {
    await page.goto('/login');
    await page.click('button:has-text("HR Admin")');
    await page.waitForURL('**/app/hrms', { timeout: 15000 });

    // Verify directory shows Joining & Service and Profile link
    await expect(page.locator('text=Joined & Service')).toBeVisible({ timeout: 10000 });
    const profileLink = page.locator('a:has-text("Profile / ID")').first();
    await expect(profileLink).toBeVisible();
    await profileLink.click();

    await page.waitForURL('**/app/employees/**', { timeout: 15000 });
    await expect(page.locator('text=Dynamic Service Duration')).toBeVisible({ timeout: 10000 });

    // Check Digital ID Card tab & open Verification page
    await page.click('button:has-text("Digital ID Card")');
    await expect(page.getByTestId('digital-id-card')).toBeVisible();

    const verifyHref = await page.locator('a:has-text("Test Verification Page")').getAttribute('href');
    expect(verifyHref).toBeTruthy();

    await page.goto(verifyHref!);
    await expect(page.locator('text=Active Employee Verified')).toBeVisible({ timeout: 10000 });
    const bodyText = await page.innerText('body');
    expect(bodyText).toContain('Privacy Notice:');
    expect(bodyText).not.toContain('basicSalary');
    expect(bodyText).not.toContain('bankAccount');
    expect(bodyText).not.toContain('@maa-mahamaya.demo');
  });

  test('Mobile viewport (390x844) renders Employee Profile and Digital ID without horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/login');
    await page.click('button:has-text("Employee")');
    await page.waitForURL('**/app/portal', { timeout: 15000 });

    await page.click('button:has-text("Digital ID Card")');
    await expect(page.getByTestId('digital-id-card')).toBeVisible({ timeout: 10000 });

    const isOverflowing = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    expect(isOverflowing).toBe(false);
  });
});
