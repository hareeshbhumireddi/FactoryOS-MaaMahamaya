import { test, expect } from '@playwright/test';

const viewports = [
  { name: '360px Mobile (Small)', width: 360, height: 640 },
  { name: '390px Mobile (iPhone)', width: 390, height: 844 },
  { name: '768px Tablet (iPad Portrait)', width: 768, height: 1024 },
  { name: '1024px Laptop/Tablet Landscape', width: 1024, height: 768 },
  { name: '1280px Standard Desktop', width: 1280, height: 720 },
  { name: '1920px Full HD Desktop', width: 1920, height: 1080 },
];

test.describe('FactoryOS AI — Comprehensive Multi-Viewport Responsive Matrix', () => {
  for (const vp of viewports) {
    test(`Responsive Layout @ ${vp.name} (${vp.width}x${vp.height}): Dashboard, Sidebar & Shift Handover`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      // 1. Check Public Landing
      await page.goto('/');
      await expect(page.locator('text=MAA MAHAMAYA').first()).toBeVisible();

      // 2. Check Login Console
      await page.goto('/login');
      await expect(page.locator('text=Enterprise Console Sign In')).toBeVisible();

      // 3. Authenticate as Company Admin
      await page.click('button:has-text("Company Admin")');
      await page.waitForURL('**/app/dashboard', { timeout: 10000 });
      await expect(page.locator('text=MAA MAHAMAYA')).toBeVisible();

      // 4. Test Shift Handover Intelligence on this viewport
      await page.goto('/app/shift-handover');
      await expect(page.locator('text=Shift Handover Intelligence')).toBeVisible();
      await expect(page.locator('text=Total Handover Logs')).toBeVisible();

      // Verify no horizontal overflow body scroll
      const isOverflowing = await page.evaluate(() => {
        return document.documentElement.scrollWidth > window.innerWidth;
      });
      expect(isOverflowing).toBe(false);
    });
  }
});
