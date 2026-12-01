import { expect, test } from '@playwright/test';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';

const api = 'http://127.0.0.1:' + (process.env.WALLET_QA_API_PORT ?? '3781');
const shots = 'screenshots/cp11';
const componentShots = 'screenshots/cp10';

test('V2-P0 profile, recipient search, transfer, history query and filters', async ({ page, request }) => {
  await request.post(api + '/reset');
  mkdirSync(shots, { recursive: true });
  const capture = async (name: string) => {
    await expect(page.locator('body')).not.toContainText(/demo|mô phỏng|thử nghiệm/i);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
    await page.screenshot({ path: shots + '/' + name + '.png', animations: 'disabled' });
  };
  await page.goto('/');
  await expect(page.getByLabel('Số dư 1.000.000 ₫')).toBeVisible();
  await capture('01-home');

  await page.getByRole('button', { name: 'Hồ sơ', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Hồ sơ tài khoản' })).toBeVisible();
  await capture('02-profile');
  await page.getByRole('button', { name: /Bình Trần.*Chọn tài khoản/ }).click();
  await expect(page.getByText('200.000 ₫', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /An Nguyễn.*Chọn tài khoản/ }).click();
  await page.getByRole('button', { name: 'Tổng quan', exact: true }).click();
  await expect(page.getByLabel('Số dư 1.000.000 ₫')).toBeVisible();

  await page.getByRole('button', { name: 'Chuyển tiền', exact: true }).click();
  const search = page.getByLabel('Tìm người nhận');
  await search.fill('zzz');
  await expect(page.getByText('Không tìm thấy người nhận.')).toBeVisible();
  await search.fill('binh');
  await expect(page.getByRole('button', { name: 'Bình Trần', exact: true })).toBeVisible();
  await capture('03-recipient');
  await page.getByRole('button', { name: 'Bình Trần', exact: true }).click();
  await page.getByLabel('Số tiền (VND)').fill('100000');
  await page.getByLabel('Lời nhắn').fill('Cà phê sáng');
  await capture('04-amount');
  await page.getByRole('button', { name: 'Tiếp tục' }).click();
  await expect(page.getByRole('heading', { name: 'Xác nhận chuyển tiền' })).toBeVisible();
  await capture('05-confirm');
  const keys: string[] = [];
  const statuses: number[] = [];
  await page.route(api + '/transfers', async route => {
    if (route.request().method() !== 'POST') return route.continue();
    keys.push(route.request().headers()['idempotency-key']);
    const response = await route.fetch();
    statuses.push(response.status());
    if (keys.length === 1) await route.abort();
    else await route.fulfill({ response });
  });
  await page.getByRole('button', { name: 'Xác nhận chuyển tiền' }).click();
  await expect(page.getByRole('alert')).toContainText('Chưa kết nối được');
  await page.getByRole('button', { name: 'Xác nhận chuyển tiền' }).click();
  expect(keys).toHaveLength(2);
  expect(keys[0]).toBeTruthy();
  expect(keys[1]).toEqual(keys[0]);
  await expect.poll(() => statuses).toEqual([201, 200]);
  await expect(page.getByRole('heading', { name: 'Chuyển tiền thành công' })).toBeVisible();
  await expect(page.locator('body')).not.toContainText(/demo|mô phỏng|thử nghiệm/i);
  await capture('06-result');

  await page.getByRole('button', { name: 'Xem lịch sử' }).click();
  await expect(page.getByText('Đến Bình Trần')).toBeVisible();
  await page.getByLabel('Tìm trong lịch sử').fill('ca phe');
  await expect(page.getByText('Đến Bình Trần')).toBeVisible();
  await page.getByRole('button', { name: 'Đã nhận' }).click();
  await expect(page.getByText('Không có giao dịch phù hợp.')).toBeVisible();
  await page.getByRole('button', { name: 'Đã gửi' }).click();
  await expect(page.getByText('Đến Bình Trần')).toBeVisible();
  await capture('07-history');
  await page.getByRole('button', { name: /Đến Bình Trần/ }).click();
  await expect(page.getByRole('heading', { name: 'Chi tiết giao dịch' })).toBeVisible();
  await expect(page.getByText('Cà phê sáng')).toBeVisible();
  await capture('08-detail');

  await page.getByRole('button', { name: 'Hồ sơ', exact: true }).click();
  await page.getByRole('button', { name: 'Đặt lại dữ liệu' }).click();
  await capture('09-reset');
  await page.getByRole('button', { name: 'Xác nhận đặt lại' }).click();
  await expect(page.getByRole('heading', { name: 'Hồ sơ tài khoản' })).toBeVisible();
  await expect(page.getByText('1.000.000 ₫', { exact: true })).toBeVisible();
});

for (const width of [360, 390, 412]) {
  test('UI-VIEWPORT-' + width + ' all components fit and remain interactive', async ({ page }) => {
    mkdirSync(componentShots, { recursive: true });
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/showcase');
    await expect(page.getByRole('heading', { name: 'Thư viện giao diện' })).toBeVisible();
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Nút đang khóa' })).toBeDisabled();
    await page.getByRole('button', { name: 'Thử thao tác' }).click();
    await expect(page.getByText('Đã bấm nút')).toBeVisible();
    await page.getByRole('button', { name: 'Đã gửi' }).click();
    const bounds = await page.getByRole('button', { name: 'Đã gửi' }).boundingBox();
    expect(bounds?.height).toBeGreaterThanOrEqual(48);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.screenshot({ path: componentShots + '/showcase-' + width + '.png', animations: 'disabled' });
    const first = await page.screenshot({ animations: 'disabled',
      mask: [page.getByLabel('Đang xử lý')] });
    const again = await page.screenshot({ animations: 'disabled', mask: [page.getByLabel('Đang xử lý')] });
    const digest = (buffer: Buffer) => createHash('sha256').update(buffer).digest('hex');
    expect(digest(again)).toEqual(digest(first));
    writeFileSync(componentShots + '/showcase-' + width + '.json', JSON.stringify({ width, stableScreenshotSha256: digest(first) }, null, 2));
  });
}
