import { test, expect } from '@playwright/test';

const routes = ['/', '/#search', '/#submit', '/#admin'];
const widths = [320, 390, 759, 760, 768, 1024, 1440];

test.describe('W026 responsive web layout', () => {
  for (const width of widths) {
    test(`no page overflow at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      for (const route of routes) {
        await page.goto(`http://127.0.0.1:4173${route}`);
        await page.waitForTimeout(150);
        const overflow = await page.evaluate(() => ({
          document: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          body: document.body.scrollWidth - document.body.clientWidth,
        }));
        expect(overflow.document).toBeLessThanOrEqual(1);
        expect(overflow.body).toBeLessThanOrEqual(1);
      }
    });
  }

  test('public mobile navigation opens and routes', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('http://127.0.0.1:4173/');
    const menuButton = page.getByRole('button', { name: 'Open navigation menu' });
    await expect(menuButton).toBeVisible();
    await menuButton.click();
    await expect(page.getByText('Search', { exact: true }).last()).toBeVisible();
  });

  test('search route renders and accepts a barcode', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 900 });
    await page.goto('http://127.0.0.1:4173/#search');
    const input = page.getByPlaceholder(/Search by product name|Nach Name|Rechercher|Pesquisar|ابحث/);
    await expect(input).toBeVisible();
    await input.fill('5601312180692');
    await page.getByRole('button', { name: 'Search' }).click();
  });
});
