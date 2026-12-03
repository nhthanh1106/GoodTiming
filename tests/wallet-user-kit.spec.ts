import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const api = 'http://127.0.0.1:' + (process.env.WALLET_QA_API_PORT ?? '3781');

for (const width of [360, 390, 412]) {
  test('USER-KIT added panels and responsive layout at ' + width, async ({ browser, baseURL, request }) => {
    await request.post(api + '/reset');
    const context = await browser.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: 2,
      isMobile: true, hasTouch: true });
    try {
      const page = await context.newPage();
      const errors: string[] = [];
      page.on('pageerror', error => errors.push(error.message));
      const click = (name: string) => page.getByRole('button', { name, exact: true }).click();
      const out = 'screenshots/ui-user-kit/' + width;
      mkdirSync(out, { recursive: true });
      async function capture(slug: string) {
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
        const scroll = page.getByTestId('home-scroll');
        expect(await scroll.evaluate(element => element.scrollWidth <= element.clientWidth)).toBeTruthy();
        await expect(page.locator('body')).not.toContainText(/demo|mô phỏng|thử nghiệm/i);
        for (const element of await page.getByRole('button').or(page.getByRole('textbox')).all()) {
          const box = await element.boundingBox();
          expect(box?.height).toBeGreaterThanOrEqual(48);
          expect(box?.x).toBeGreaterThanOrEqual(0);
          expect(box!.x + box!.width).toBeLessThanOrEqual(width + 0.5);
        }
        await page.screenshot({ path: out + '/' + slug + '.png', animations: 'disabled', fullPage: true });
      }
      await page.goto(baseURL!);
      await expect(page.getByLabel('Số dư 1.000.000 ₫')).toBeVisible();
      await expect(page.getByTestId('home-service-grid').getByRole('button')).toHaveCount(12);
      await expect(page.getByTestId('home-quick-tray').getByRole('button')).toHaveCount(4);
      await expect(page.getByTestId('home-tabs').getByRole('button')).toHaveCount(5);
      await click('Ưu đãi');
      await expect(page.getByRole('heading', { name: 'Ưu đãi của bạn' })).toBeVisible();
      await capture('13-perks');
      await click('Nhận 50 điểm');
      await expect(page.getByText('150 điểm', { exact: true })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Đã nhận 50 điểm' })).toBeDisabled();
      await click('Lưu Một buổi cà phê');
      await expect(page.getByText('Phiếu đã lưu · 1')).toBeVisible();
      await page.getByLabel('Tìm ưu đãi').fill('zzzz');
      await expect(page.getByText('Không tìm thấy ưu đãi.')).toBeVisible();
      await click('Mã cá nhân');
      await expect(page.getByRole('heading', { name: 'Mã cá nhân' })).toBeVisible();
      await capture('14-code');
      await click('Thông tin mã');
      await expect(page.getByText('Chọn tài khoản để cập nhật thông tin định danh hiển thị.', { exact: true })).toBeVisible();
      await click('Chọn tài khoản cho mã cá nhân');
      await expect(page.getByRole('heading', { name: 'Hồ sơ tài khoản' })).toBeVisible();
      await click('Tổng quan');
      await click('Hóa đơn điện');
      await expect(page.getByRole('heading', { name: 'Hóa đơn điện' })).toBeVisible();
      await capture('15-bill');
      await expect(page.getByRole('button', { name: 'Tiếp tục hóa đơn' })).toBeDisabled();
      await page.getByLabel('Mã khách hàng').fill('BAD');
      await click('Tiếp tục hóa đơn');
      await expect(page.getByRole('alert')).toContainText('MOMO0001');
      await page.getByLabel('Mã khách hàng').fill('MOMO0001');
      await click('Tiếp tục hóa đơn');
      await expect(page.getByText('250.000 ₫', { exact: true })).toBeVisible();
      await click('Hoàn tất hóa đơn');
      await expect(page.getByText('Đã hoàn tất')).toBeVisible();
      expect(await (await request.get(api + '/accounts')).json()).toEqual(
        expect.arrayContaining([expect.objectContaining({ id: 'A', balance: 1000000 })]));
      expect(errors).toEqual([]);
    } finally {
      await context.close();
    }
  });
}
