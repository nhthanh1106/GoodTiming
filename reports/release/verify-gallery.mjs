import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { writeFileSync } from 'node:fs';
import { chromium, expect } from '@playwright/test';

const browser = await chromium.launch();
const result = { result: 'IN_PROGRESS', screens: 15, imagesPerWidth: 30, widths: [], pageErrors: [] };
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  page.on('pageerror', error => result.pageErrors.push(error.message));
  await page.goto(pathToFileURL(resolve('screenshots/ui-overhaul/index.html')).href);
  await expect(page.locator('article')).toHaveCount(15);
  for (const width of [360, 390, 412]) {
    await page.getByRole('button', { name: width + ' px', exact: true }).click();
    await expect(page.locator('figure img')).toHaveCount(30);
    await page.locator('figure img').evaluateAll((pictures, width) => {
      for (const picture of pictures) {
        if (!picture.src.includes('/' + width + '/')) throw new Error('Wrong width');
        picture.loading = 'eager';
      }
    }, width);
    await expect.poll(() => page.locator('figure img').evaluateAll(pictures =>
      pictures.filter(picture => !picture.complete || !picture.naturalWidth).length)).toBe(0);
    result.widths.push(width);
  }
  await page.screenshot({ path: 'reports/release/gallery-preview.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.deepEqual(result.pageErrors, []);
  result.result = 'PASS';
} finally {
  await browser.close();
  writeFileSync('reports/release/gallery-verification.json', JSON.stringify(result, null, 2) + '\n');
}
console.log('PASS | release gallery | 15 pairs / 90 image loads / 3 widths / no page errors');
