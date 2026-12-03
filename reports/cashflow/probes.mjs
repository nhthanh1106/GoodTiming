import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { writeFileSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';
import { chromium, expect } from '@playwright/test';

const web = 'http://127.0.0.1:48081';
const api = 'http://127.0.0.1:43781';
const report = process.env.WALLET_PROBE_REPORT ?? 'reports/cashflow/probes.json';
const audit = { scope: 'Chromium + isolated local API, supplemental to baseline', checks: [] };
for (const port of [43781, 48081]) {
  const probe = createServer();
  probe.listen({ host: '127.0.0.1', port, exclusive: true });
  await once(probe, 'listening');
  const closed = once(probe, 'close');
  probe.close();
  await closed;
}
const server = spawn(process.execPath, ['tests/serve-demo.mjs'], {
  env: { ...process.env, WALLET_QA_WEB_PORT: '48081', WALLET_QA_API_PORT: '43781' },
  stdio: ['ignore', 'ignore', 'inherit'],
});
let browser;
let active = 'server';
let posts = 0;
let rejectHistory = false;

async function check(id, run) {
  active = id;
  await run();
  audit.checks.push({ id, result: 'PASS' });
}

try {
  let ready = false;
  for (let i = 0; i < 40; i++) {
    if (server.exitCode !== null) throw new Error('QA server exited');
    try { ready = (await fetch(api + '/health')).ok && (await fetch(web)).ok; } catch {}
    if (ready) break;
    await wait(250);
  }
  assert.ok(ready, 'isolated API and browser server not ready');
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.route(/^http:\/\/127\.0\.0\.1:(3781|43781|43933)\//, async route => {
    const target = new URL(route.request().url());
    if (route.request().method() === 'POST' && target.pathname === '/transfers') posts++;
    if (rejectHistory && target.pathname.endsWith('/history')) {
      rejectHistory = false;
      await route.abort();
      return;
    }
    const reply = await route.fetch({ url: api + target.pathname + target.search });
    await route.fulfill({ response: reply });
  });
  const button = name => page.getByRole('button', { name, exact: true });
  const heading = name => page.getByRole('heading', { name, exact: true });
  await page.goto(web);
  await expect(page.getByLabel('Số dư 1.000.000 ₫')).toBeVisible();

  await check('EX-01 dashboard shortcut opens activity', async () => {
    await button('Xem hoạt động').click();
    await expect(heading('Lịch sử giao dịch')).toBeVisible();
    await expect(page.getByText('Chưa có giao dịch.')).toBeVisible();
    await button('Tổng quan').click();
    await expect(heading('Tổng quan')).toBeVisible();
  });

  await check('EX-04 recipient scope and id in search', async () => {
    await button('Chuyển tiền').click();
    const input = page.getByLabel('Tìm người nhận');
    await input.fill('an nguyen a');
    await expect(page.getByText('Không tìm thấy người nhận.')).toBeVisible();
    await input.fill('binh tran b');
    await expect(button('Bình Trần')).toBeVisible();
  });

  await check('EX-02 back button retains steps', async () => {
    await button('Bình Trần').click();
    await expect(heading('Nhập số tiền')).toBeVisible();
    await button('Quay lại').click();
    await expect(heading('Chọn người nhận')).toBeVisible();
    await button('Bình Trần').click();
  });

  await check('EX-05 invalid no POST, note max length and optional', async () => {
    const amount = page.getByLabel('Số tiền (VND)');
    await amount.fill('0');
    await button('Tiếp tục').click();
    await expect(page.getByRole('alert')).toContainText('lớn hơn 0');
    assert.equal(posts, 0);
    const note = page.getByLabel('Lời nhắn');
    await note.pressSequentially('x'.repeat(121));
    await expect(note).toHaveValue('x'.repeat(120));
    await note.fill('');
    await amount.fill('100000');
    await button('Tiếp tục').click();
    await expect(heading('Xác nhận chuyển tiền')).toBeVisible();
  });

  await check('EX-06 confirmation values and edit', async () => {
    for (const value of ['An Nguyễn', 'Bình Trần', '100.000 ₫', '—']) {
      await expect(page.getByText(value, { exact: true })).toBeVisible();
    }
    await button('Sửa thông tin').click();
    await expect(heading('Nhập số tiền')).toBeVisible();
    await expect(page.getByLabel('Số tiền (VND)')).toHaveValue('100000');
    await button('Tiếp tục').click();
    await button('Xác nhận chuyển tiền').click();
    await expect(heading('Chuyển tiền thành công')).toBeVisible();
    assert.equal(posts, 1);
  });

  await check('EX-08 history GET error then retry', async () => {
    rejectHistory = true;
    await button('Xem lịch sử').click();
    await expect(page.getByRole('alert')).toContainText('Chưa kết nối được');
    await button('Thử lại lịch sử').click();
    await expect(page.getByText('Đến Bình Trần')).toBeVisible();
  });

  await check('EX-09 counterpart, code, amount and direction filters', async () => {
    const filter = page.getByLabel('Tìm trong lịch sử');
    for (const query of ['binh tran', 'binh tran b', '100000']) {
      await filter.fill(query);
      await expect(page.getByText('Đến Bình Trần')).toBeVisible();
    }
    await filter.fill('100001');
    await expect(page.getByText('Không có giao dịch phù hợp.')).toBeVisible();
    await filter.fill('100000');
    await button('Đã nhận').click();
    await expect(page.getByText('Không có giao dịch phù hợp.')).toBeVisible();
    await button('Đã gửi').click();
    await expect(page.getByText('Đến Bình Trần')).toBeVisible();
  });

  await check('EX-10 detail shows exact transfer amount', async () => {
    await page.getByRole('button', { name: /Đến Bình Trần/ }).click();
    await expect(heading('Chi tiết giao dịch')).toBeVisible();
    await expect(page.getByText('100.000 ₫', { exact: true })).toBeVisible();
    await expect(page.getByText('—', { exact: true })).toBeVisible();
  });

  await check('EX-11 profile id and balance change with active account', async () => {
    await button('Hồ sơ').click();
    for (const value of ['A', '900.000 ₫']) await expect(page.getByText(value, { exact: true })).toBeVisible();
    await page.getByRole('button', { name: /Bình Trần.*Chọn tài khoản/ }).click();
    for (const value of ['B', '300.000 ₫']) await expect(page.getByText(value, { exact: true })).toBeVisible();
    await button('Lịch sử').click();
    await expect(page.getByText('Từ An Nguyễn')).toBeVisible();
    await button('Đã nhận').click();
    await expect(page.getByText('Từ An Nguyễn')).toBeVisible();
    await button('Đã gửi').click();
    await expect(page.getByText('Không có giao dịch phù hợp.')).toBeVisible();
    await button('Hồ sơ').click();
    await expect(heading('Hồ sơ tài khoản')).toBeVisible();
  });

  await check('EX-12 cancel preserves transaction, confirm restores seed and clears history', async () => {
    await button('Đặt lại dữ liệu').click();
    await button('Hủy').click();
    await expect(heading('Hồ sơ tài khoản')).toBeVisible();
    await expect(page.getByText('300.000 ₫', { exact: true })).toBeVisible();
    const history = async () => (await fetch(api + '/accounts/B/history')).json();
    assert.equal((await history()).length, 1);
    await button('Đặt lại dữ liệu').click();
    await button('Xác nhận đặt lại').click();
    await expect(heading('Hồ sơ tài khoản')).toBeVisible();
    await expect(page.getByText('200.000 ₫', { exact: true })).toBeVisible();
    assert.deepEqual(await history(), []);
  });
  audit.result = 'PASS';
} catch (error) {
  audit.result = 'FAIL';
  audit.checks.push({ id: active, result: 'FAIL', detail: error.message });
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  if (server.exitCode === null) {
    const exited = once(server, 'exit');
    server.kill();
    await exited;
  }
  writeFileSync(report, JSON.stringify(audit, null, 2)+'\n');
  console.log(JSON.stringify(audit, null, 2));
}
