import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const api = 'http://127.0.0.1:' + (process.env.WALLET_QA_API_PORT ?? '3781');
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const shotRoot = 'screenshots/ui-v3';

for (const width of [360, 390, 412]) {
  test('UI-V3 12-screen walkthrough and responsive audit at ' + width, async ({ browser, baseURL, request }) => {
    test.setTimeout(60000);
    expect((await request.post(api + '/reset')).ok()).toBeTruthy();
    const context = await browser.newContext({
      viewport: { width, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    });
    try {
      const page = await context.newPage();
      const errors: string[] = [];
      page.on('pageerror', error => errors.push(error.message));
      const click = (name: string) => button(page, name).click();
      const text = (label: string) => page.getByText(label, { exact: true });
      const snap = async (name: string, heading: string, required: string[]) => {
        await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
        await expect(page.locator('body')).not.toContainText(/demo|mô phỏng|thử nghiệm/i);
        for (const value of required) await expect(text(value)).toBeVisible();
        const scroll = page.getByTestId(/^(home|screen)-scroll$/);
        const clipped = await scroll.evaluate(container => {
          const viewport = document.documentElement.clientWidth;
          return document.documentElement.scrollWidth > viewport || container.scrollWidth > container.clientWidth;
        });
        expect(clipped).toBeFalsy();
        for (const control of await page.getByRole('button').or(page.getByRole('textbox')).all()) {
          const bounds = await control.boundingBox();
          expect(bounds).not.toBeNull();
          expect(bounds!.height).toBeGreaterThanOrEqual(48);
          expect(bounds!.x).toBeGreaterThanOrEqual(-0.5);
          expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width + 0.5);
        }
        mkdirSync(shotRoot + '/' + width, { recursive: true });
        await page.screenshot({ path: shotRoot + '/' + width + '/' + name + '.png',
          animations: 'disabled', fullPage: true });
      };
      await page.goto(baseURL!);
      await expect(page.getByLabel('Số dư 1.000.000 ₫')).toBeVisible();
      await snap('01-home', 'Tổng quan', ['Gửi khoản đầu tiên', 'Hành động nhanh',
        'Số dư ví', 'Dịch vụ', 'Gợi ý cho bạn']);
      await click('Tất cả dịch vụ');
      await snap('02-services', 'Khám phá dịch vụ', ['Chuyển tiền', 'Dịch vụ chưa hỗ trợ', 'Nạp điện thoại']);
      await click('Thanh toán hóa đơn, Chưa hỗ trợ');
      await expect(text('Ví MoMo chưa hỗ trợ thanh toán hóa đơn.')).toBeVisible();
      await click('Đóng thông tin');
      await click('Đóng');
      await click('Tìm tính năng');
      await page.getByLabel('Tìm trong tiện ích').fill('chuyen');
      await snap('03-search', 'Tìm tính năng', ['Chuyển tiền']);
      await click('Chuyển tiền');
      await snap('04-recipient', 'Chọn người nhận', ['Danh sách người nhận', 'Mã tài khoản B']);
      await click('Bình Trần');
      await page.getByLabel('Số tiền (VND)').fill('100000');
      await page.getByLabel('Lời nhắn').fill('Cà phê sáng');
      await snap('05-amount', 'Nhập số tiền', ['Người nhận', 'Bình Trần', 'Lời nhắn']);
      await click('Tiếp tục');
      await snap('06-confirm', 'Xác nhận chuyển tiền', ['100.000 ₫', 'Thông tin giao dịch', 'Số dư ví']);
      await click('Xác nhận chuyển tiền');
      await snap('07-result', 'Chuyển tiền thành công', ['100.000 ₫', 'Biên nhận giao dịch', 'Thời gian']);
      await click('Xem lịch sử');
      await expect(text('Đến Bình Trần')).toBeVisible();
      await click('Đã gửi');
      await snap('08-history', 'Lịch sử giao dịch', ['Đến Bình Trần', 'Giao dịch gần đây', 'Đã nhận']);
      await click('Đến Bình Trần');
      await expect(text('Cà phê sáng')).toBeVisible();
      await snap('09-detail', 'Chi tiết giao dịch', ['Thông tin bản ghi', 'Cà phê sáng', '100.000 ₫']);
      await click('Hồ sơ');
      await snap('10-profile', 'Hồ sơ tài khoản', ['900.000 ₫', 'Đổi tài khoản', 'Quản lý dữ liệu']);
      await click('Tổng quan');
      await click('Thông báo');
      await snap('11-notifications', 'Thông báo', ['Giao dịch 100.000 ₫']);
      await click('Đóng');
      await click('Hồ sơ');
      await click('Đặt lại dữ liệu');
      await snap('12-reset', 'Đặt lại dữ liệu', ['Xóa lịch sử giao dịch', 'Hủy', 'Xác nhận đặt lại']);
      await click('Hủy');
      await expect(text('900.000 ₫')).toBeVisible();
      expect(errors).toEqual([]);
    } finally {
      await context.close();
    }
  });
}

test('UI-V3 detail and reset failures support safe retry', async ({ page, request }) => {
  expect((await request.post(api + '/reset')).ok()).toBeTruthy();
  const transfer = await request.post(api + '/transfers', {
    headers: { 'Idempotency-Key': 'ui-v3-detail-retry' },
    data: { sender: 'A', recipient: 'B', amount: 1000, note: '' },
  });
  expect(transfer.ok()).toBeTruthy();
  let detailAttempts = 0;
  let resetAttempts = 0;
  await page.route(api + '/transfers/*', route => ++detailAttempts === 1 ? route.abort() : route.continue());
  await page.route(api + '/reset', route => ++resetAttempts === 1 ? route.abort() : route.continue());
  await page.goto('/');
  await button(page, 'Lịch sử').click();
  await button(page, 'Đến Bình Trần').click();
  await expect(page.getByRole('alert')).toContainText('Chưa kết nối được');
  await button(page, 'Thử lại chi tiết').click();
  await expect(page.getByText('1.000 ₫', { exact: true })).toBeVisible();
  await button(page, 'Hồ sơ').click();
  await button(page, 'Đặt lại dữ liệu').click();
  await button(page, 'Xác nhận đặt lại').click();
  await expect(page.getByRole('alert')).toContainText('Chưa kết nối được');
  expect(await (await request.get(api + '/accounts/A/history')).json()).toHaveLength(1);
  await button(page, 'Xác nhận đặt lại').click();
  await expect(page.getByText('1.000.000 ₫', { exact: true })).toBeVisible();
  expect(await (await request.get(api + '/accounts/A/history')).json()).toHaveLength(0);
});
