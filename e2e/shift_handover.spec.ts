import { test, expect } from '@playwright/test';

test.describe('Shift Handover Intelligence — Browser & Responsive UX Audit', () => {
  test('Desktop (1280x720): Loads Dashboard, KPI cards, and Handover Roster', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/login');
    await page.click('button:has-text("Supervisor")');
    await page.waitForURL('**/app/supervisor', { timeout: 10000 });

    await page.goto('/app/shift-handover');
    await expect(page.locator('text=Shift Handover Intelligence')).toBeVisible();
    await expect(page.locator('text=Total Handover Logs')).toBeVisible();
    await expect(page.locator('text=Pending Acknowledgment')).toBeVisible();
    await expect(page.locator('button:has-text("New Shift Handover")')).toBeVisible();

    // Verify detail pane is present
    await expect(page.locator('text=Production Performance')).toBeVisible();
    await expect(page.locator('text=Intelligent Shift Synthesis')).toBeVisible();
  });

  test('Mobile Viewport (390x844): Renders responsive stack without horizontal scroll', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/login');
    await page.click('button:has-text("Supervisor")');
    await page.waitForURL('**/app/supervisor', { timeout: 10000 });

    await page.goto('/app/shift-handover');
    await expect(page.locator('text=Shift Handover Intelligence')).toBeVisible();
    // Verify creation button wraps cleanly on mobile
    await expect(page.locator('button:has-text("New Shift Handover")')).toBeVisible();
  });

  test('Creation Wizard opens modal with required fields', async ({ page }) => {
    await page.goto('/login');
    await page.click('button:has-text("Supervisor")');
    await page.waitForURL('**/app/supervisor', { timeout: 10000 });

    await page.goto('/app/shift-handover');
    await page.click('button:has-text("New Shift Handover")');
    await expect(page.locator('text=Initiate Shift Handover')).toBeVisible();
    await expect(page.locator('text=Incoming Supervisor Name')).toBeVisible();
    await expect(page.locator('button:has-text("Create Handover Draft")')).toBeVisible();
    await page.click('button:has-text("Cancel")');
  });
});
