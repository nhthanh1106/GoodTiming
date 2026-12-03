import { expect, test } from '@playwright/test';

const api = 'http://127.0.0.1:' + (process.env.WALLET_QA_API_PORT ?? '3781');
test.beforeEach(async ({ request }) => { expect((await request.post(api + '/reset')).ok()).toBeTruthy(); });

test('Release unlock button releases reserved money without debiting the wallet', async ({ page, request }) => {
  const initial = await (await request.get(api + '/assistant/A')).json();
  const rent = initial.events.find((row: any) => row.source === 'bill');
  expect((await request.post(api + '/assistant/A/pockets/lock', { data: { eventIds: [rent.id], key: 'release-ui-lock' } })).ok()).toBeTruthy();
  await page.goto('/#cashflow');
  await page.getByRole('button', { name: 'Quản lý nguồn tiền giữ riêng', exact: true }).click();
  const release = page.getByRole('button', { name: 'Mở khóa ' + rent.title, exact: true });
  await release.click();
  await expect(release).toHaveCount(0);
  const after = await (await request.get(api + '/assistant/A')).json();
  expect(after.protectedAmount).toBe(0);
  expect(after.availableBalance).toBe(initial.balance);
  expect(after.balance).toBe(initial.balance);
  await page.reload();
  await expect(page.getByTestId('protected-pocket')).toBeVisible();
  expect((await (await request.get(api + '/assistant/A')).json()).protectedAmount).toBe(0);
});

test('Release merchant uses the configured API directly without request forwarding', async ({ page, request }) => {
  const response = await request.get('/wallet-config.json');
  expect(response.ok()).toBeTruthy();
  expect(await response.json()).toEqual({ apiBaseUrl: api });
  await page.goto('/merchant-demo/?account=A');
  const sent = page.waitForRequest(req => req.method() === 'POST' && req.url() === api + '/assistant/A/merchant/intents');
  await page.getByRole('button', { name: /^Thanh toán bằng Ví MoMo/ }).click();
  await sent;
  await expect(page.getByTestId('merchant-checkout')).toBeVisible();
  await page.getByRole('button', { name: 'Bỏ đơn', exact: true }).click();
  await page.getByRole('button', { name: 'Quay lại cửa hàng mẫu', exact: true }).click();
  await expect(page.locator('#result')).toContainText(/đã bỏ đơn/i);
});
