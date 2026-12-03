import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { forwardCashflowAPI } from './helpers/cashflow-forwarding';

const api = 'http://127.0.0.1:' + (process.env.WALLET_QA_API_PORT ?? '3781');
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });
const state = async (request: any) => (await request.get(api + '/assistant/A')).json();
const addDays = (date: string, days: number) => new Date(Date.parse(date + 'T12:00:00Z') + days * 86400000).toISOString().slice(0, 10);
test.beforeEach(async ({ context }) => { await forwardCashflowAPI(context); });

async function enter(page: Page) {
  await page.goto('/');
  await expect(page.getByLabel('Số dư 1.000.000 ₫')).toBeVisible();
  await button(page, 'Trợ lý dòng tiền').click();
  await expect(page.getByTestId('cashflow-budget')).toContainText('10.000');
}

async function inspect(page: Page, width: number) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  const scroll = page.getByTestId('screen-scroll');
  expect(await scroll.evaluate(element => element.scrollWidth <= element.clientWidth)).toBeTruthy();
  await expect(page.locator('body')).not.toContainText(/demo|mô phỏng|thử nghiệm/i);
  for (const control of await page.getByTestId('cashflow-assistant').getByRole('button').or(
    page.getByTestId('cashflow-assistant').getByRole('textbox')).or(
      page.getByTestId('cashflow-assistant').getByRole('switch')).all()) {
    const bounds = await control.boundingBox();
    expect(bounds).not.toBeNull();
    expect(bounds!.height, await control.getAttribute('aria-label') ?? 'control').toBeGreaterThanOrEqual(48);
    expect(bounds!.x).toBeGreaterThanOrEqual(-0.5);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width + 0.5);
  }
}

for (const width of [360, 390, 412]) {
  test('CASHFLOW actual sample journey and screenshots at ' + width, async ({ browser, baseURL, request }) => {
    test.setTimeout(120000);
    expect((await request.post(api + '/reset')).ok()).toBeTruthy();
    const context = await browser.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: 2,
      isMobile: true, hasTouch: true });
    await forwardCashflowAPI(context);
    const out = 'screenshots/cashflow/' + width;
    mkdirSync(out, { recursive: true });
    mkdirSync('reports/cashflow', { recursive: true });
    const shots: string[] = [];
    try {
      const page = await context.newPage();
      const errors: string[] = [];
      page.on('pageerror', error => errors.push(error.message));
      async function capture(slug: string) {
        await inspect(page, width);
        await page.screenshot({ path: out + '/' + slug + '.png', fullPage: true, animations: 'disabled' });
        shots.push(slug);
      }
      await page.goto(baseURL!);
      await expect(page.getByLabel('Số dư 1.000.000 ₫')).toBeVisible();
      await expect(button(page, 'Trợ lý dòng tiền')).toBeEnabled();
      await page.screenshot({ path: out + '/00-home-entry.png', fullPage: true, animations: 'disabled' });
      shots.push('00-home-entry');
      await button(page, 'Trợ lý dòng tiền').click();
      await expect(page.getByTestId('cashflow-budget')).toContainText('10.000');
      await capture('01-cashflow-calendar');

      await button(page, 'Thiết lập kế hoạch').click();
      await expect(page.getByRole('heading', { name: 'Kế hoạch của bạn', exact: true })).toBeVisible();
      await capture('02-plan-settings');
      await button(page, 'Quay lại lịch dòng tiền').click();
      await button(page, 'Chi tiết Tiền phòng').click();
      await expect(page.getByRole('heading', { name: 'Chi tiết khoản thu chi', exact: true })).toBeVisible();
      await capture('03-event-details');
      await button(page, 'Quay lại lịch dòng tiền').click();

      await button(page, 'Đọc khoản nợ từ chat').click();
      await button(page, 'Điền đoạn chat mẫu').click();
      const before = await state(request);
      await button(page, 'Nhận diện khoản nợ').click();
      await expect(page.getByTestId('cashflow-proposals')).toContainText('Minh');
      expect((await state(request)).events.length).toBe(before.events.length);
      await capture('04-chat-proposals');
      await button(page, /^Duyệt /).first().click();
      await expect(page.getByRole('heading', { name: 'Duyệt khoản được nhận diện', exact: true })).toBeVisible();
      await capture('05-proposal-review');
      await button(page, 'Quay lại lịch dòng tiền').click();

      await button(page, 'Phanh Tay').click();
      await expect(page.getByTestId('purchase-checkout')).toBeVisible();
      await capture('06-purchase-checkout');
      await button(page, 'Kiểm tra khoản mua').click();
      await expect(page.getByTestId('handbrake-warning')).toContainText('350.000');
      await expect(page.getByTestId('handbrake-warning')).toContainText('Tiền phòng');
      expect((await state(request)).balance).toBe(1_000_000);
      await page.getByTestId('screen-scroll').evaluate(element => { element.scrollTop = 0; });
      await expect(page.getByTestId('handbrake-warning')).toBeInViewport({ ratio: 1 });
      const navigation = await page.getByTestId('home-tabs').boundingBox();
      expect(navigation).not.toBeNull();
      for (const choice of ['Để dành 10 phút rồi hỏi lại', 'Vẫn mua', 'Bỏ đơn']) {
        await expect(button(page, choice)).toBeInViewport({ ratio: 1 });
        const bounds = await button(page, choice).boundingBox();
        expect(bounds!.y + bounds!.height, choice + ' must remain above the bottom navigation').toBeLessThanOrEqual(navigation!.y + 0.5);
      }
      await capture('07-handbrake-warning');
      await button(page, 'Để dành 10 phút rồi hỏi lại').click();
      await expect(page.getByTestId('saved-purchases')).toContainText('Đang để dành');
      expect((await state(request)).balance).toBe(1_000_000);
      await capture('08-held-purchase');

      await page.reload();
      await expect(page.getByTestId('cashflow-assistant')).toBeVisible();
      await button(page, 'Khoản đã lưu').click();
      await expect(page.getByTestId('saved-purchases')).toContainText('Đang để dành');
      await button(page, 'Nhắc nợ').click();
      await expect(page.getByTestId('cashflow-reminders')).toBeVisible();
      await capture('09-reminder-permission');
      await button(page, 'Khoản đã lưu').click();
      await button(page, /^Xem lại /).first().click();
      await expect(page.getByTestId('handbrake-warning')).toContainText('350.000');
      await button(page, 'Vẫn mua').click();
      await expect(page.getByTestId('saved-purchases')).toContainText('Đã mua');
      const after = await state(request);
      expect(after.balance).toBe(550_000);
      expect(after.forecast.shortage.amount).toBe(350_000);
      await button(page, /^Phản hồi /).first().click();
      await button(page, 'Mua nhưng không dùng').click();
      await page.getByLabel('Lý do phản hồi', { exact: true }).fill('Mua vội nhưng đã có tai nghe ở nhà.');
      await capture('10-purchase-feedback');
      await button(page, 'Lưu phản hồi').click();
      await expect(page.getByText('Đã lưu phản hồi và cập nhật mô hình cá nhân. Phản hồi không tự hoàn tiền.', { exact: true })).toBeVisible();
      const feedback = (await state(request)).feedback;
      expect(feedback.some((row: any) => row.kind === 'unused' && row.reason.includes('đã có tai nghe'))).toBeTruthy();
      expect((await state(request)).balance).toBe(550000);
      await button(page, 'Về tổng quan').click();
      await expect(page.getByLabel('Số dư 550.000 ₫')).toBeVisible();
      expect(errors).toEqual([]);
      writeFileSync('reports/cashflow/browser-' + width + '.json', JSON.stringify({ width, shots, pageErrors: errors,
        expectedAfterPurchaseBalance: 550000, actualAfterPurchaseBalance: after.balance,
        expectedShortage: 350000, actualShortage: after.forecast.shortage.amount,
        mode: after.analysisMode }, null, 2));
    } finally { await context.close(); }
  });
}

test('CASHFLOW failed reads can retry and browser back returns to the wallet', async ({ page, request }) => {
  expect((await request.post(api + '/reset')).ok()).toBeTruthy();
  await page.route('**/assistant/A', route => route.abort());
  await page.goto('/');
  await expect(page.getByLabel('Số dư 1.000.000 ₫')).toBeVisible();
  await button(page, 'Trợ lý dòng tiền').click();
  await expect(page.getByRole('alert')).toContainText('Chưa kết nối được');
  await page.unroute('**/assistant/A');
  await button(page, 'Tải lại dữ liệu').click();
  await expect(page.getByTestId('cashflow-budget')).toContainText('10.000');
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Tổng quan', exact: true })).toBeVisible();
  await expect(page.getByLabel('Số dư 1.000.000 ₫')).toBeVisible();
});

test('CASHFLOW cancel does not spend and stale preview requires refresh', async ({ page, request }) => {
  expect((await request.post(api + '/reset')).ok()).toBeTruthy();
  await enter(page);
  await button(page, 'Phanh Tay').click();
  await button(page, 'Kiểm tra khoản mua').click();
  await expect(page.getByTestId('handbrake-warning')).toBeVisible();
  const initial = await state(request);
  expect((await request.put(api + '/assistant/A/plan', { data: {
    payday: initial.plan.payday, reserve: 1000, autoRemind: false,
  } })).ok()).toBeTruthy();
  await button(page, 'Vẫn mua').click();
  await expect(page.getByTestId('cashflow-error')).toBeVisible();
  expect((await state(request)).balance).toBe(1_000_000);
  await button(page, 'Tính lại khoản mua').click();
  await expect(page.getByTestId('cashflow-error')).not.toBeVisible();
  await button(page, 'Bỏ đơn').click();
  await expect(page.getByTestId('saved-purchases')).toContainText('Đã bỏ đơn');
  expect((await state(request)).balance).toBe(1_000_000);
});

test('CASHFLOW forms update the plan, support CRUD and confirm edited chat proposals', async ({ page, request }) => {
  test.setTimeout(90000);
  expect((await request.post(api + '/reset')).ok()).toBeTruthy();
  await enter(page);
  const originalPlan = (await state(request)).plan;
  await button(page, 'Thiết lập kế hoạch').click();
  await page.getByLabel('Ngày nhận lương (YYYY-MM-DD)', { exact: true }).fill(addDays(originalPlan.payday, 2));
  await page.getByLabel('Dự phòng tối thiểu (VND)', { exact: true }).fill('10000');
  await button(page, 'Lưu kế hoạch').click();
  await expect(page.getByTestId('cashflow-budget')).toContainText('7.500');
  await button(page, 'Thiết lập kế hoạch').click();
  await page.getByLabel('Ngày nhận lương (YYYY-MM-DD)', { exact: true }).fill(originalPlan.payday);
  await page.getByLabel('Dự phòng tối thiểu (VND)', { exact: true }).fill('0');
  await button(page, 'Lưu kế hoạch').click();
  await expect(page.getByTestId('cashflow-budget')).toContainText('10.000');

  await button(page, 'Thêm khoản thu chi').click();
  await page.getByLabel('Tên khoản thu chi', { exact: true }).fill('Internet bổ sung');
  await page.getByLabel('Số tiền (VND)', { exact: true }).fill('0');
  await button(page, 'Lưu khoản thu chi').click();
  await expect(page.getByRole('alert')).toContainText('lớn hơn 0');
  await page.getByLabel('Số tiền (VND)', { exact: true }).fill('50000');
  await button(page, 'Lưu khoản thu chi').click();
  await expect(page.getByTestId('cashflow-budget')).toContainText('5.000');
  await button(page, 'Chi tiết Internet bổ sung').click();
  await page.getByLabel('Số tiền (VND)', { exact: true }).fill('20000');
  await button(page, 'Lưu thay đổi khoản').click();
  await expect(page.getByTestId('cashflow-budget')).toContainText('8.000');
  await button(page, 'Chi tiết Internet bổ sung').click();
  await button(page, 'Xóa khoản này').click();
  await button(page, 'Xác nhận xóa khoản').click();
  await expect(page.getByTestId('cashflow-budget')).toContainText('10.000');
  expect((await state(request)).events.some((row: any) => row.title === 'Internet bổ sung')).toBeFalsy();

  await button(page, 'Đọc khoản nợ từ chat').click();
  await page.getByLabel('Nội dung đoạn chat', { exact: true }).fill('Minh nợ tôi 200k');
  await button(page, 'Nhận diện khoản nợ').click();
  await expect(page.getByTestId('cashflow-proposals')).toContainText('Chưa rõ ngày');
  await button(page, /^Duyệt /).first().click();
  await page.getByLabel('Tên khoản thu chi', { exact: true }).fill('Thu nợ Minh đã duyệt');
  await page.getByLabel('Số tiền (VND)', { exact: true }).fill('250000');
  await page.getByLabel('Ngày đến hạn (YYYY-MM-DD)', { exact: true }).fill(addDays(originalPlan.today, 1));
  await button(page, 'Xác nhận thêm vào lịch').click();
  await expect(page.getByText('Đã lưu khoản thu chi. Dự báo đã được cập nhật.', { exact: true })).toBeVisible();
  const afterChat = await state(request);
  const debt = afterChat.events.find((row: any) => row.title === 'Thu nợ Minh đã duyệt');
  expect(debt.amount).toBe(250000);
  expect(debt.confirmed).toBeFalsy();
  expect(afterChat.balance).toBe(1000000);
  await button(page, 'Quay lại lịch dòng tiền').click();
  await expect(page.getByTestId('cashflow-budget')).toContainText('10.000');
  await button(page, 'Chi tiết Thu nợ Minh đã duyệt').click();
  await button(page, 'Xác nhận đã thu').click();
  await expect(page.getByTestId('cashflow-budget')).toContainText('1.250.000');
  expect((await state(request)).balance).toBe(1250000);

  await button(page, 'Tìm khoản định kỳ').click();
  await expect(page.getByTestId('cashflow-proposals')).toContainText('Internet gia đình');
  const proposals = (await state(request)).proposals;
  const recurring = proposals.find((row: any) => row.source === 'recurring' && row.status === 'pending');
  expect(recurring).toBeTruthy();
  await button(page, 'Duyệt ' + recurring.title).click();
  await button(page, 'Xác nhận thêm vào lịch').click();
  await expect(page.getByText('Đã lưu khoản thu chi. Dự báo đã được cập nhật.', { exact: true })).toBeVisible();
  expect((await state(request)).events.some((row: any) => row.source === 'recurring')).toBeTruthy();
});

test('CASHFLOW planned and unknown context preserve the dual-condition gate on web', async ({ page, request }) => {
  expect((await request.post(api + '/reset')).ok()).toBeTruthy();
  await enter(page);
  await button(page, 'Phanh Tay').click();
  await button(page, 'Đã cân nhắc').click();
  await button(page, 'Kiểm tra khoản mua').click();
  await expect(page.getByTestId('handbrake-nudge')).toContainText('Nhắc nhẹ');
  await expect(page.getByTestId('handbrake-nudge')).toContainText('350.000');
  await expect(page.getByTestId('handbrake-warning')).not.toBeVisible();
  await button(page, 'Sửa khoản mua').click();
  await button(page, 'Không rõ ngữ cảnh').click();
  await button(page, 'Kiểm tra khoản mua').click();
  await expect(page.getByTestId('handbrake-nudge')).toContainText('Chưa đủ tín hiệu');
  await expect(page.getByTestId('handbrake-warning')).not.toBeVisible();
  expect((await state(request)).balance).toBe(1000000);
});

test('CASHFLOW reminder setup and settlement work through UI without duplicate local delivery', async ({ page, request }) => {
  test.setTimeout(60000);
  expect((await request.post(api + '/reset')).ok()).toBeTruthy();
  await enter(page);
  const today = (await state(request)).plan.today;
  await button(page, 'Thêm khoản thu chi').click();
  await page.getByLabel('Tên khoản thu chi', { exact: true }).fill('Chi trả phần ăn trưa');
  await button(page, 'Phải thu').click();
  await page.getByLabel('Số tiền (VND)', { exact: true }).fill('50000');
  await page.getByLabel('Ngày đến hạn (YYYY-MM-DD)', { exact: true }).fill(today);
  await page.getByLabel('Người liên quan', { exact: true }).fill('Chi');
  await page.getByRole('switch', { name: 'Cho phép nhắc khoản này', exact: true }).click();
  await expect(page.getByRole('switch', { name: 'Cho phép nhắc khoản này', exact: true })).toHaveAttribute('aria-checked', 'true');
  await button(page, 'Lưu khoản thu chi').click();
  await expect(page.getByTestId('cashflow-calendar')).toContainText('Chi trả phần ăn trưa');
  await button(page, 'Nhắc nợ').click();
  await page.getByRole('switch', { name: 'Cho phép nhắc nợ trong ứng dụng', exact: true }).click();
  await expect(page.getByRole('switch', { name: 'Cho phép nhắc nợ trong ứng dụng', exact: true })).toHaveAttribute('aria-checked', 'true');
  await button(page, 'Kiểm tra nhắc nợ ngay').click();
  await expect(page.getByText('Đã xử lý các khoản đến hạn qua kênh local. Không gửi tin ra bên ngoài.', { exact: true })).toBeVisible();
  const first = await state(request);
  const debt = first.events.find((row: any) => row.title === 'Chi trả phần ăn trưa');
  expect(first.reminders.filter((row: any) => row.eventId === debt.id).length).toBe(1);
  await button(page, 'Kiểm tra nhắc nợ ngay').click();
  expect((await state(request)).reminders.filter((row: any) => row.eventId === debt.id).length).toBe(1);
  await button(page, 'Lịch dòng tiền').click();
  await button(page, 'Chi tiết Chi trả phần ăn trưa').click();
  await button(page, 'Xác nhận đã thu').click();
  await expect(page.getByTestId('cashflow-budget')).toContainText('1.050.000');
  await button(page, 'Nhắc nợ').click();
  await button(page, 'Kiểm tra nhắc nợ ngay').click();
  const settled = await state(request);
  expect(settled.balance).toBe(1050000);
  expect(settled.reminders.filter((row: any) => row.eventId === debt.id).length).toBe(1);
  expect(settled.events.find((row: any) => row.id === debt.id).status).toBe('settled');
});
