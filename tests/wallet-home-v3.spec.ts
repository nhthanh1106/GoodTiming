import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const api = 'http://127.0.0.1:' + (process.env.WALLET_QA_API_PORT ?? '3781');
const shots = 'screenshots/ui-cp03';

for (const width of [360, 390, 412]) {
  test('UI-CP03 layout, scroll and touch targets at ' + width, async ({ browser, baseURL, request }) => {
    expect((await request.post(api + '/reset')).ok()).toBeTruthy();
    const context = await browser.newContext({ viewport: { width, height: 844 },
      deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    try {
      const page = await context.newPage();
      await page.goto(baseURL!);
      await expect(page.getByLabel('Số dư 1.000.000 ₫')).toBeVisible();
      await expect(page.locator('body')).not.toContainText(/demo|mô phỏng|thử nghiệm/i);
      const scroll = page.getByTestId('home-scroll');
      const ids = ['home-header', 'home-entry', 'home-promo', 'home-quick-actions',
        'home-balance', 'home-service-grid', 'home-recommendation'];
      let previousTop = -1;
      for (const id of ids) {
        const bounds = await page.getByTestId(id).boundingBox();
        expect(bounds).not.toBeNull();
        expect(bounds!.y).toBeGreaterThan(previousTop);
        expect(bounds!.x).toBeGreaterThanOrEqual(0);
        expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width + 0.5);
        previousTop = bounds!.y;
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      expect(await scroll.evaluate(node => node.scrollWidth <= node.clientWidth)).toBeTruthy();
      for (const bounds of await page.getByRole('button').all().then(buttons =>
        Promise.all(buttons.map(button => button.boundingBox())))) {
        expect(bounds?.height).toBeGreaterThanOrEqual(48);
      }
      await expect(page.getByTestId('home-tabs')).toBeInViewport();
      mkdirSync(shots, { recursive: true });
      await page.screenshot({ path: shots + '/v3-home-' + width + '.png', fullPage: true, animations: 'disabled' });
      const extra = await scroll.evaluate(node => node.scrollHeight - node.clientHeight);
      if (width === 390) {
        await page.setViewportSize({ width, height: 844 + Math.max(0, extra) + 1 });
        expect(await scroll.evaluate(node => node.scrollHeight - node.clientHeight)).toBe(0);
        await page.screenshot({ path: shots + '/v3-home-390-full.png', fullPage: true, animations: 'disabled' });
      }
      await page.setViewportSize({ width, height: 590 });
      await page.getByRole('button', { name: 'Mở lịch sử' }).scrollIntoViewIfNeeded();
      expect(await scroll.evaluate(node => node.scrollTop)).toBeGreaterThan(0);
      await expect(page.getByRole('button', { name: 'Mở lịch sử' })).toBeInViewport();
      await expect(page.getByTestId('home-tabs')).toBeInViewport();
    } finally {
      await context.close();
    }
  });
}

test('UI-CP03 every Home shortcut reaches its demo destination', async ({ page, request }) => {
  expect((await request.post(api + '/reset')).ok()).toBeTruthy();
  await page.goto('/');
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  for (const [label, destination] of [
    ['Chuyển tiền', 'Chọn người nhận'],
    ['Người nhận', 'Chọn người nhận'],
    ['Bắt đầu chuyển tiền', 'Chọn người nhận'],
    ['Xem hoạt động', 'Lịch sử giao dịch'],
    ['Lịch sử giao dịch', 'Lịch sử giao dịch'],
    ['Mở lịch sử', 'Lịch sử giao dịch'],
    ['Đổi tài khoản', 'Hồ sơ tài khoản'],
    ['Tài khoản', 'Hồ sơ tài khoản'],
    ['Lịch sử', 'Lịch sử giao dịch'],
    ['Hồ sơ', 'Hồ sơ tài khoản'],
    ['Quản lý dữ liệu, Đặt lại dữ liệu', 'Đặt lại dữ liệu'],
  ]) {
    await button(label).click();
    await expect(page.getByRole('heading', { name: destination, exact: true })).toBeVisible();
    await button(destination === 'Chọn người nhận' ? 'Quay lại' :
      destination === 'Đặt lại dữ liệu' ? 'Hủy' : 'Tổng quan').click();
    await expect(page.getByTestId('home-header')).toBeVisible();
  }
  await button('Bình Trần Chọn tài khoản').click();
  await expect(page.getByLabel('Số dư 200.000 ₫')).toBeVisible();
});

test('UI-CP03 local search, Back, and session notifications', async ({ page, request }) => {
  expect((await request.post(api + '/reset')).ok()).toBeTruthy();
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await button('Tìm tính năng').click();
  const input = page.getByRole('textbox', { name: 'Tìm trong tiện ích' });
  await input.fill('zzz');
  await expect(page.getByText('Không tìm thấy tính năng.')).toBeVisible();
  await page.goBack();
  await expect(page.getByTestId('home-entry')).toBeVisible();
  await button('Tìm tính năng').click();
  await input.fill('chuyen tien');
  await expect(button('Chuyển tiền')).toBeVisible();
  await button('Chuyển tiền').click();
  await expect(page.getByRole('heading', { name: 'Chọn người nhận' })).toBeVisible();
  await button('Quay lại').click();
  await button('Thông báo').click();
  await expect(page.getByText('Chưa có thông báo giao dịch trong phiên này.')).toBeVisible();
  await button('Đóng').click();
  await expect(page.getByTestId('home-entry')).toBeVisible();
  await button('Chuyển tiền').click();
  await button('Bình Trần').click();
  await page.getByLabel('Số tiền (VND)').fill('1000');
  await button('Tiếp tục').click();
  await button('Xác nhận chuyển tiền').click();
  await expect(page.getByRole('heading', { name: 'Chuyển tiền thành công' })).toBeVisible();
  await button('Tổng quan').click();
  await button('Thông báo').click();
  await button('Giao dịch 1.000 ₫').click();
  await expect(page.getByRole('heading', { name: 'Chuyển tiền thành công' })).toBeVisible();
  await button('Tổng quan').click();
  await page.reload();
  await button('Thông báo').click();
  await expect(page.getByText('Chưa có thông báo giao dịch trong phiên này.')).toBeVisible();
  expect(errors).toEqual([]);
});
