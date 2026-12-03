import { writeFileSync } from 'node:fs';
import { chromium, expect } from '@playwright/test';
const web = 'http://127.0.0.1:48338', api = 'http://127.0.0.1:43933';
const response = await fetch(api + '/assistant/A'); if (!response.ok) throw Error('Preview API unavailable');
const state = await response.json(), browser = await chromium.launch();
const format = value => new Intl.NumberFormat('vi-VN').format(value);
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } }), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(web + '/#cashflow');
  await expect(page.getByTestId('cashflow-budget')).toContainText(format(state.balance));
  await expect(page.getByTestId('cashflow-budget')).toContainText(format(state.forecast.dailyBudget));
  await expect(page.getByTestId('protected-pocket')).toContainText(format(state.availableBalance));
  await page.getByRole('button', { name: 'Đọc khoản nợ từ chat', exact: true }).click();
  await page.getByRole('button', { name: 'Dùng ảnh chat mẫu', exact: true }).click();
  await expect(page.getByTestId('debt-image-preview')).toBeVisible();
  await expect(page.getByLabel('Tên của bạn trong đoạn chat', { exact: true })).toHaveValue('An');
  // Do not POST extraction, salary, payment or any other mutation in the user's persistent preview.
  await page.goto(web + '/merchant-demo/'); await expect(page.getByRole('button', { name: /^Thanh toán bằng Ví MoMo/ })).toBeVisible();
  await page.goto(web + '/cashflow-v2-review/'); const imageCounts = [];
  for (const width of [360, 390, 412]) {
    await page.getByRole('button', { name: width + ' px', exact: true }).click();
    await page.locator('img').evaluateAll(nodes => nodes.forEach(n => n.loading = 'eager'));
    await page.waitForFunction(() => Array.from(document.images).length === 15 && Array.from(document.images).every(n => n.complete && n.naturalWidth > 0));
    imageCounts.push({ width, loaded: await page.locator('img').count() });
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390); expect(errors).toEqual([]);
  const testClock = await fetch(api + '/__recording/clock', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  expect(testClock.status).toBe(404);
  const after = await (await fetch(api + '/assistant/A')).json(); expect(after.balance).toBe(state.balance); expect(after.purchases.length).toBe(state.purchases.length);
  writeFileSync('reports/cashflow-v2/preview-browser.json', JSON.stringify({ status: 'PASS', web, api, readonly: true, balance: state.balance,
    budget: state.forecast.dailyBudget, available: state.availableBalance, protected: state.protectedAmount,
    screenshotGallery: imageCounts, sampleImageLoaded: true, merchantPageLoaded: true, recordingClockDisabled: true, pageErrors: errors }, null, 2));
  console.log('Persistent preview verified without spending or resetting user sample data;45 gallery images loaded.');
} finally { await browser.close(); }
