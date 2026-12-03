import { expect, test, type Page, type APIRequestContext } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { forwardCashflowAPI } from './helpers/cashflow-forwarding';

const api = 'http://127.0.0.1:' + (process.env.WALLET_QA_API_PORT ?? '3781');
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });
const state = async (request: APIRequestContext) => (await request.get(api + '/assistant/A')).json();
async function enter(page: Page) { await page.goto('/#cashflow'); await expect(page.getByTestId('cashflow-budget')).toBeVisible(); }
async function inspect(page: Page, width: number) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  expect(await page.getByTestId('screen-scroll').evaluate(element => element.scrollWidth <= element.clientWidth)).toBeTruthy();
  for (const control of await page.getByTestId('cashflow-assistant').getByRole('button').or(page.getByTestId('cashflow-assistant').getByRole('textbox')).or(page.getByTestId('cashflow-assistant').getByRole('checkbox')).all()) {
    const rect = await control.boundingBox(); if (!rect) continue;
    expect(rect.height, await control.getAttribute('aria-label') ?? 'control').toBeGreaterThanOrEqual(48);
    expect(rect.x).toBeGreaterThanOrEqual(-.5); expect(rect.x + rect.width).toBeLessThanOrEqual(width + .5);
  }
}
test.beforeEach(async ({ request, context }) => { await forwardCashflowAPI(context); expect((await request.post(api + '/reset')).ok()).toBeTruthy(); });

for (const width of [360, 390, 412]) {
  test('UPGRADE actual screenshot OCR, call, pocket and presentation at ' + width, async ({ browser, baseURL, request }) => {
    test.setTimeout(180000);
    const context = await browser.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await forwardCashflowAPI(context);
    const out = 'screenshots/cashflow-v2/' + width; mkdirSync(out, { recursive: true });
    const shots: string[] = [], errors: string[] = [];
    try {
      const page = await context.newPage(); page.on('pageerror', error => errors.push(error.message));
      const capture = async (slug: string, target?: string) => { if (target) await page.getByTestId(target).scrollIntoViewIfNeeded(); await inspect(page, width); await page.screenshot({ path: out + '/' + slug + '.png', animations: 'disabled', fullPage: true }); shots.push(slug); };
      await page.goto(baseURL! + '/#cashflow'); await expect(page.getByTestId('cashflow-budget')).toBeVisible();
      await capture('01-cashflow-calendar');
      await button(page, 'Đọc khoản nợ từ chat').click();
      await page.getByTestId('screenshot-input').setInputFiles(resolve('tests/fixtures/debt-chat.png'));
      await expect(page.getByTestId('debt-image-preview')).toBeVisible();
      await page.getByLabel('Tên của bạn trong đoạn chat', { exact: true }).fill('An');
      await capture('02-screenshot-upload', 'debt-image-preview');
      const before = await state(request);
      await button(page, 'Trích xuất nợ từ ảnh').click();
      await expect(page.getByTestId('cashflow-proposals')).toContainText('Minh', { timeout: 90000 });
      const extracted = await state(request), proposals = extracted.proposals.filter((row: any) => row.source === 'screenshot');
      expect(extracted.events.length).toBe(before.events.length); expect(proposals.length).toBe(2);
      expect(proposals.some((row: any) => row.party === 'Minh' && row.amount === 200000 && row.direction === 'in')).toBeTruthy();
      expect(proposals.some((row: any) => row.party === 'Lan' && row.amount === 150000 && row.direction === 'out')).toBeTruthy();
      for (const row of proposals) { expect(row.imageHash).toMatch(/^[a-f0-9]{64}$/); expect(row.ocrEngine).toMatch(/Tesseract.*vie\+eng.*local/); }
      await capture('03-ocr-reviewed-proposals', 'cashflow-proposals');
      await button(page, /^Duyệt /).first().click(); await expect(page.getByTestId('cashflow-event-form')).toBeVisible();
      await page.getByLabel('Tên khoản thu chi', { exact: true }).fill('Khoản nợ đã kiểm tra từ ảnh');
      await capture('04-debt-review', 'cashflow-event-form');
      await button(page, 'Xác nhận thêm vào lịch').click();
      await expect(page.getByText('Đã lưu khoản thu chi. Dự báo đã được cập nhật.', { exact: true })).toBeVisible();
      expect((await state(request)).events.some((row: any) => row.title === 'Khoản nợ đã kiểm tra từ ảnh' && row.source === 'screenshot')).toBeTruthy();
      await button(page, 'Quay lại lịch dòng tiền').click();
      await button(page, 'Nhận lương mẫu').click(); await page.getByLabel('Lương mẫu (VND)', { exact: true }).fill('10000000');
      const preSalary = await state(request);
      await button(page, 'Xác nhận đã nhận lương mẫu').click(); await expect(page.getByTestId('salary-call')).toContainText('10.000.000');
      expect((await state(request)).balance).toBe(preSalary.balance + 10000000);
      await capture('05-incoming-salary-call', 'salary-call');
      await page.getByTestId('salary-answer').click(); await expect(page.getByTestId('salary-call')).toContainText('ĐANG TRÒ CHUYỆN');
      await capture('06-salary-call-answered', 'salary-call');
      await button(page, 'Giữ riêng khoản đã chọn').click();
      await expect(page.getByText('Đã giữ riêng tiền cho các khoản đã chọn. Tổng tài sản không đổi.', { exact: true })).toBeVisible();
      const locked = await state(request); expect(locked.protectedAmount).toBeGreaterThan(0); expect(locked.availableBalance + locked.protectedAmount).toBe(locked.balance);
      await capture('07-protected-pocket', 'protected-pocket');
      await button(page, 'Kết thúc cuộc gọi').click(); await expect(page.getByTestId('salary-call')).toHaveCount(0);
      await page.reload(); await expect(page.getByTestId('protected-pocket')).toContainText(new Intl.NumberFormat('vi-VN').format(locked.protectedAmount));
      expect((await state(request)).protectedAmount).toBe(locked.protectedAmount);
      await button(page, 'Phanh Tay').click(); await button(page, 'Xem ma trận Phanh Tay').click();
      await page.getByText(/^I là chỉ số bốc đồng/).scrollIntoViewIfNeeded();
      await capture('08-decision-matrix');
      await expect(page.getByText('Phanh đỏ', { exact: true })).toHaveCount(2);
      await expect(page.getByText('Nhắc nhẹ', { exact: true })).toHaveCount(6);
      // Each comparison below is a real browser state backed by the isolated local API.
      expect((await request.post(api + '/reset')).ok()).toBeTruthy(); await page.goto(baseURL! + '/#cashflow');
      await button(page, 'Phanh Tay').click(); await button(page, 'Đã cân nhắc').click(); await button(page, 'Kiểm tra khoản mua').click();
      await expect(page.getByTestId('handbrake-nudge')).toBeVisible(); await capture('09-gentle-financial-nudge', 'handbrake-nudge');
      await button(page, 'Bỏ đơn').click(); await expect(page.getByTestId('learning-profile')).toContainText('1 lần cập nhật');
      await button(page, 'Xem cách cá nhân hóa').click(); await capture('10-personal-learning', 'learning-profile');
      await button(page, 'Phanh Tay').click(); await button(page, 'Kiểm tra khoản mua').click();
      await expect(page.getByTestId('handbrake-warning')).toBeVisible(); await capture('11-red-brake', 'handbrake-warning');
      await button(page, 'Để dành 10 phút rồi hỏi lại').click(); await expect(page.getByTestId('hold-followup')).toContainText('Hỏi lại sau');
      await capture('12-ten-minute-hold', 'hold-followup');
      const clock = await request.post(api + '/__recording/clock', { data: { advanceSeconds: 600 } }); expect(clock.ok()).toBeTruthy();
      await page.reload(); await button(page, 'Khoản đã lưu').click(); await expect(page.getByTestId('hold-followup')).toContainText('Đã đủ 10 phút');
      await capture('13-followup-due', 'hold-followup');
      await page.goto(baseURL! + '/merchant-demo/?account=A'); await button(page, /^Thanh toán bằng Ví MoMo/).click();
      await expect(page.getByTestId('merchant-checkout')).toBeVisible(); await capture('14-merchant-wallet-payment', 'merchant-checkout');
      await button(page, 'Bỏ đơn').click(); await button(page, 'Quay lại cửa hàng mẫu').click(); await expect(page.locator('#result')).toContainText(/đã bỏ đơn/i);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await page.screenshot({ path: out + '/15-merchant-return.png', animations: 'disabled', fullPage: true }); shots.push('15-merchant-return');
      expect(errors).toEqual([]);
      mkdirSync('reports/cashflow-v2', { recursive: true });
      writeFileSync('reports/cashflow-v2/screenshots-' + width + '.json', JSON.stringify({ status: 'PASS', width, screenshots: shots, ocrActual: true, overflow: false, pageErrors: errors, followupClock: 'isolated recording clock advanced 600s; real backend reviewDue verified' }, null, 2));
    } finally { await context.close(); }
  });
}

test('UPGRADE planned broken purchase gets financial nudge and decisions update real model', async ({ page, request }) => {
  await enter(page); await button(page, 'Phanh Tay').click(); await button(page, 'Đã cân nhắc').click();
  await button(page, 'Kiểm tra khoản mua').click();
  await expect(page.getByTestId('handbrake-nudge')).toContainText('lưu ý tài chính'); await expect(page.getByTestId('handbrake-warning')).toHaveCount(0);
  const preview = (await state(request)).purchases[0]; expect(preview.assessment.impulseBand).toBe('low'); expect(preview.assessment.financialBand).toBe('broken');
  await button(page, 'Bỏ đơn').click(); await expect(page.getByTestId('saved-purchases')).toBeVisible(); let data = await state(request);
  expect(data.learningModel.updates).toBe(1); await expect(page.getByTestId('learning-profile')).toContainText('Đã cập nhật trọng số');
  await button(page, /^Phản hồi /).first().click(); await button(page, 'Mua nhưng không dùng').click(); await page.getByLabel('Lý do phản hồi', { exact: true }).fill('Tôi đã có món tương tự nên không dùng.');
  await button(page, 'Lưu phản hồi').click(); await expect(page.getByTestId('learning-profile')).toContainText('2 lần cập nhật'); data = await state(request); expect(data.learningModel.updates).toBe(2);
  expect(data.feedback[0].kind).toBe('unused'); await expect(page.getByTestId('learning-profile')).toContainText('2 lần cập nhật');
});

test('UPGRADE merchant hands payment to wallet and returns actual cancelled status', async ({ page, request }) => {
  await page.goto('/merchant-demo/?account=A');
  await button(page, /^Thanh toán bằng Ví MoMo/).click(); await expect(page.getByTestId('merchant-checkout')).toBeVisible();
  await expect(page.getByTestId('purchase-checkout')).toBeVisible(); await button(page, 'Bỏ đơn').click();
  await expect(page.getByTestId('merchant-checkout')).toContainText('Đã bỏ đơn');
  const data = await state(request); expect(data.merchantIntents[0].status).toBe('cancelled'); expect(data.balance).toBe(1000000);
  await button(page, 'Quay lại cửa hàng mẫu').click(); await expect(page.locator('#result')).toContainText(/đã bỏ đơn/i);
});

test('UPGRADE refund credits once, returned-fault is not impulse training', async ({ page, request }) => {
  await enter(page); await button(page, 'Phanh Tay').click(); await button(page, 'Kiểm tra khoản mua').click();
  await button(page, 'Vẫn mua').click(); await expect(page.getByTestId('saved-purchases')).toBeVisible(); const bought = await state(request), purchase = bought.purchases[0];
  expect(bought.balance).toBe(550000); expect(bought.learningModel.updates).toBe(1);
  await button(page, /^Hoàn tiền /).click(); await button(page, 'Sản phẩm lỗi').click(); await button(page, /^Xác nhận hoàn tiền /).click();
  await expect(page.getByTestId('saved-purchases')).toContainText('Đã hoàn');
  const refunded = await state(request); expect(refunded.balance).toBe(1000000); expect(refunded.learningModel.updates).toBe(bought.learningModel.updates);
  expect(refunded.purchases.find((row: any) => row.id === purchase.id).refundedAmount).toBe(450000);
  await page.reload(); await button(page, 'Khoản đã lưu').click(); await expect(button(page, /^Hoàn tiền /)).toHaveCount(0);
});

test('UPGRADE reloaded held merchant checkout automatically asks again at actual due time', async ({ page, request }) => {
  await page.clock.install();
  await page.goto('/merchant-demo/?account=A'); await button(page, /^Thanh toán bằng Ví MoMo/).click();
  await expect(page.getByTestId('merchant-checkout')).toBeVisible();
  await button(page, 'Để dành 10 phút rồi hỏi lại').click(); await expect(page.getByTestId('saved-purchases')).toBeVisible();
  await page.reload(); await expect(page.getByTestId('purchase-checkout')).toBeVisible();
  await expect(page.getByTestId('hold-followup')).toContainText('Hỏi lại sau');
  const before = await state(request), current = before.purchases[0]; expect(current.reviewDue).toBe(false);
  const dueRefresh = page.waitForResponse(response => response.url().includes('/assistant/A') && response.request().method() === 'GET');
  expect((await request.post(api + '/__recording/clock', { data: { advanceSeconds: 600 } })).ok()).toBeTruthy();
  // Both clocks advance solely in this isolated test; the server still computes reviewDue.
  await page.clock.fastForward(600000); await dueRefresh;
  await expect(page.getByTestId('hold-followup')).toContainText('Đã đủ 10 phút');
  const after = await state(request); expect(after.balance).toBe(before.balance); expect(after.purchases[0].reviewDue).toBe(true);
  expect(after.merchantIntents[0].status).toBe('held'); await expect(button(page, /^Hỏi lại /)).toBeVisible();
});
