import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium, expect } from '@playwright/test';

const browser = await chromium.launch();
const checked = [];
try {
  for (const width of [360, 390, 412]) {
    const page = await browser.newPage({ viewport: { width, height: 844 }, deviceScaleFactor: 2,
      isMobile: true, hasTouch: true });
    await page.goto('http://127.0.0.1:48338/');
    await expect(page.getByRole('heading', { name: 'Tổng quan', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Bắt đầu chuyển tiền', exact: true })).toContainText('Chuyển ngay');
    await expect(page.locator('body')).not.toContainText(/demo|mô phỏng|thử nghiệm/i);
    assert.ok(!/demo/i.test(await page.title()));
    const marked = await page.locator('[aria-label],input[placeholder]').evaluateAll(elements => elements
      .map(element => element.getAttribute('aria-label') || element.getAttribute('placeholder'))
      .filter(value => /demo|mô phỏng|thử nghiệm/i.test(value)));
    assert.deepEqual(marked, []);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    mkdirSync('screenshots/ui-copy-cleanup/' + width, { recursive: true });
    await page.screenshot({ path: 'screenshots/ui-copy-cleanup/' + width + '/01-home.png', animations: 'disabled' });
    checked.push({ width, visiblePrototypeLabels: 0, markedAccessibilityLabels: 0 });
    await page.close();
  }
} finally { await browser.close(); }
writeFileSync('reports/ui-copy-cleanup/browser-check.json', JSON.stringify({ result: 'PASS', checked }, null, 2));
console.log('PASS | current home copy and accessibility labels checked at 360/390/412');
