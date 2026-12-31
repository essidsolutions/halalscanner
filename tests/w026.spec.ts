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

  test('public navbar stays aligned across landing search and submit', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const positions: number[] = [];

    for (const route of ['/', '/#search', '/#submit']) {
      await page.goto(`http://127.0.0.1:4173${route}`);
      await page.waitForTimeout(150);
      const brand = page.getByRole('link', { name: 'HalalScanner home' });
      await expect(brand).toBeVisible();
      const box = await brand.boundingBox();
      expect(box).not.toBeNull();
      positions.push(Math.round(box!.x));
    }

    expect(Math.max(...positions) - Math.min(...positions)).toBeLessThanOrEqual(1);
  });

  test('light theme keeps key public surfaces legible', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });

    for (const route of ['/', '/#search', '/#submit']) {
      await page.goto(`http://127.0.0.1:4173${route}`);
      await page.waitForTimeout(150);
      let contrast: { brandColor: string | null } = { brandColor: null };
      for (let attempt = 0; attempt < 2; attempt += 1) {
        await page.locator('[aria-label="Theme"]').first().click();
        await page.waitForTimeout(250);
        contrast = await page.evaluate(() => {
        const brand = document.querySelector('[aria-label="HalalScanner home"]');
        const brandText = brand
          ? Array.from(brand.querySelectorAll('*')).find((element) =>
              element.textContent === 'HalalScanner',
            ) as HTMLElement | undefined
          : undefined;
        return {
          brandColor: brandText ? getComputedStyle(brandText).color : null,
        };
        });
        if (contrast.brandColor === 'rgb(23, 32, 51)') break;
      }

      expect(contrast.brandColor).toBe('rgb(23, 32, 51)');
    }
  });
});
