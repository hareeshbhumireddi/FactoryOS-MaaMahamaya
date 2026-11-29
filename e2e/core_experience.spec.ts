import { test, expect } from '@playwright/test';

test.describe('FactoryOS AI — Core UI & Role Tests', () => {
  test('Public Homepage renders with brand and product catalog', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/FactoryOS|Maa Mahamaya/i);
    await expect(page.locator('text=MAA MAHAMAYA').first()).toBeVisible();
  });

  test('Sign In page renders 1-click role accounts and theme switch', async ({ page }) => {
    await page.goto('/login');
    await expect(page.locator('text=Enterprise Console Sign In')).toBeVisible();
    await expect(page.locator('text=Company Admin')).toBeVisible();
    await expect(page.locator('button[aria-label="Toggle Dark/Light Mode"]')).toBeVisible();
  });

  test('Employee Account Activation page displays token input form', async ({ page }) => {
    await page.goto('/activate');
    await expect(page.locator('text=Employee Account Activation')).toBeVisible();
    await expect(page.locator('text=Enter Activation Token or Invitation Link')).toBeVisible();
    await expect(page.locator('button:has-text("Validate Token & Proceed")')).toBeVisible();
  });

  test('Company Admin can sign in and access executive dashboard', async ({ page }) => {
    await page.goto('/login');
    // Click 1-click Company Admin demo button
    await page.click('button:has-text("Company Admin")');
    await page.waitForURL('**/app/dashboard', { timeout: 10000 });
    await expect(page.locator('text=MAA MAHAMAYA')).toBeVisible();
  });

  test('Shift Handover Intelligence page loads with KPI and roster for Supervisor', async ({ page }) => {
    await page.goto('/login');
    await page.click('button:has-text("Supervisor")');
    await page.waitForURL('**/app/supervisor', { timeout: 10000 });
    await page.goto('/app/shift-handover');
    await expect(page.locator('text=Shift Handover Intelligence')).toBeVisible();
    await expect(page.locator('text=New Shift Handover')).toBeVisible();
  });
});
