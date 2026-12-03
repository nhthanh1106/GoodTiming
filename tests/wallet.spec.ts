import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const qaApi = 'http://127.0.0.1:' + (process.env.WALLET_QA_API_PORT ?? '3781');
const qaWeb = 'http://127.0.0.1:' + (process.env.WALLET_QA_WEB_PORT ?? '8081');

test('UI-E2E demo transfer, both balances, history detail and reset', async ({ page, request }) => {
  expect((await request.post(qaApi + '/reset')).ok()).toBeTruthy();
  const screenshots = 'screenshots/cp11/regression-v1';
  mkdirSync(screenshots, { recursive: true });
  const pageErrors: string[] = [];
  const requestOrigins = new Set<string>();
  page.on('request', request => { requestOrigins.add(new URL(request.url()).origin); });
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto('/');
  await expect(page.getByLabel('Số dư 1.000.000 ₫')).toBeVisible();
  await expect(page.locator('body')).not.toContainText(/demo|mô phỏng|thử nghiệm/i);
  await page.screenshot({ path: screenshots + '/wallet-home.png', fullPage: true });
  await page.getByRole('button', { name: 'Lịch sử', exact: true }).click();
  await expect(page.getByText('Chưa có giao dịch.')).toBeVisible();
  await page.getByRole('button', { name: 'Tổng quan', exact: true }).click();
  await page.getByRole('button', { name: 'Chuyển tiền', exact: true }).click();
  await page.getByRole('button', { name: 'Bình Trần', exact: true }).click();
  await page.getByLabel('Số tiền (VND)').fill('0');
  await page.getByRole('button', { name: 'Tiếp tục' }).click();
  await expect(page.getByRole('alert')).toContainText('lớn hơn 0');
  await page.getByLabel('Số tiền (VND)').fill('100000');
  await page.getByLabel('Lời nhắn').fill('Gửi thử ví MoMo');
  await page.getByRole('button', { name: 'Tiếp tục' }).click();
  await expect(page.getByRole('heading', { name: 'Xác nhận chuyển tiền' })).toBeVisible();
  await page.screenshot({ path: screenshots + '/wallet-confirm.png', fullPage: true });
  await page.getByRole('button', { name: 'Xác nhận chuyển tiền' }).click();
  await expect(page.getByRole('heading', { name: 'Chuyển tiền thành công' })).toBeVisible();
  await expect(page.locator('body')).not.toContainText(/demo|mô phỏng|thử nghiệm/i);
  await expect(page.getByText('100.000 ₫', { exact: true })).toBeVisible();
  await page.screenshot({ path: screenshots + '/wallet-result.png', fullPage: true });
  await page.getByRole('button', { name: 'Xem lịch sử' }).click();
  await expect(page.getByText('Đến Bình Trần')).toBeVisible();
  await page.screenshot({ path: screenshots + '/wallet-history.png', fullPage: true });
  await page.getByRole('button', { name: /Đến Bình Trần/ }).click();
  await expect(page.getByRole('heading', { name: 'Chi tiết giao dịch' })).toBeVisible();
  await expect(page.getByText('Gửi thử ví MoMo')).toBeVisible();
  await page.getByRole('button', { name: 'Tổng quan', exact: true }).click();
  await expect(page.getByLabel('Số dư 900.000 ₫')).toBeVisible();
  await page.getByRole('button', { name: /Bình Trần.*Chọn tài khoản/ }).click();
  await expect(page.getByLabel('Số dư 300.000 ₫')).toBeVisible();
  await page.getByRole('button', { name: 'Lịch sử', exact: true }).click();
  await expect(page.getByText('Từ An Nguyễn')).toBeVisible();
  await page.getByRole('button', { name: 'Tổng quan', exact: true }).click();
  await page.getByRole('button', { name: 'Đặt lại dữ liệu' }).click();
  await page.getByRole('button', { name: 'Xác nhận đặt lại' }).click();
  await expect(page.getByLabel('Số dư 200.000 ₫')).toBeVisible();
  expect(pageErrors).toEqual([]);
  expect([...requestOrigins].sort()).toEqual([qaApi, qaWeb].sort());
});

test('UI-RETRY loading disables transfer and a failed initial read can be retried', async ({ page, request }) => {
  expect((await request.post(qaApi + '/reset')).ok()).toBeTruthy();
  let attempts = 0;
  let releaseFailure: () => void = () => {};
  const paused = new Promise<void>(resolve => { releaseFailure = resolve; });
  await page.route(qaApi + '/accounts', async route => {
    if (++attempts === 1) {
      await paused;
      await route.abort();
    } else {
      await route.continue();
    }
  });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Chuyển tiền', exact: true })).toBeDisabled();
  releaseFailure();
  await expect(page.getByRole('alert')).toContainText('Chưa kết nối được');
  await page.getByRole('button', { name: 'Thử lại', exact: true }).click();
  await expect(page.getByLabel('Số dư 1.000.000 ₫')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Chuyển tiền', exact: true })).toBeEnabled();
});
