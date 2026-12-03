import { writeFileSync } from 'node:fs';
import { chromium, expect } from '@playwright/test';
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('http://127.0.0.1:48338/#cashflow');
  await expect(page.getByTestId('cashflow-budget')).toContainText('10.000');
  await expect(page.getByTestId('cashflow-budget')).toContainText('1.000.000');
  await page.getByRole('button', { name: 'Phanh Tay', exact: true }).click();
  await expect(page.getByLabel('Giá khoản mua (VND)', { exact: true })).toHaveValue('450000');
  await page.getByRole('button', { name: 'Về tổng quan', exact: true }).click();
  await expect(page.getByLabel('Số dư 1.000.000 ₫')).toBeVisible();
  await page.goto('http://127.0.0.1:48338/cashflow-review/');
  const images = page.locator('img[data-slug]');
  await expect(images).toHaveCount(11);
  const widths = [];
  for (const width of [360, 390, 412]) {
    await page.getByRole('button', { name: width + ' px', exact: true }).click();
    await images.evaluateAll(nodes => nodes.forEach(node => { node.loading = 'eager'; }));
    await page.waitForFunction(() => Array.from(document.querySelectorAll('img')).every(img => img.complete && img.naturalWidth > 0));
    const loaded = await images.evaluateAll(nodes => nodes.filter(node => node.complete && node.naturalWidth > 0).length);
    expect(loaded).toBe(11); widths.push({ width, loaded });
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  expect(errors).toEqual([]);
  writeFileSync('reports/cashflow/preview-browser.json', JSON.stringify({ status: 'PASS',
    web: 'http://127.0.0.1:48338/#cashflow', persistentPreview: true, readonly: true,
    expectedBalance: 1000000, expectedBudget: 10000, galleryImages: widths, pageErrors: errors }, null, 2) + '\n');
  console.log('Persistent preview and all 33 gallery images verified in browser.');
} finally { await browser.close(); }
