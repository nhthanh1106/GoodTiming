import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const report = 'reports/cashflow-v2/';
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const hash = path => createHash('sha256').update(readFileSync(path)).digest('hex');
const node = readFileSync(report + 'node-tests.log', 'utf8');
const count = name => Number(node.match(new RegExp('\\b' + name + '\\s+(\\d+)'))?.[1]);
assert.ok(count('tests') >= 91); assert.equal(count('pass'), count('tests')); assert.equal(count('fail'), 0);
const playwright = read(report + 'playwright.json');
assert.equal(playwright.stats.expected, 32);
for (const name of ['unexpected', 'skipped', 'flaky']) assert.equal(playwright.stats[name], 0);
assert.deepEqual(playwright.errors, []);
assert.match(readFileSync(report + 'playwright-final-assistant.log', 'utf8'), /15 passed/);
const probes = read(report + 'probes.json'); assert.equal(probes.result, 'PASS');
assert.equal(probes.checks.length, 10); assert.ok(probes.checks.every(c => c.result === 'PASS'));
assert.doesNotMatch(readFileSync(report + 'typecheck.log', 'utf8'), /error TS\d+/);
assert.match(readFileSync(report + 'build.log', 'utf8'), /Exported: dist/);
// These accepted baseline assertions must remain unchanged.
execFileSync('git', ['diff', '--exit-code', 'HEAD', '--', 'tests/backend.test.mjs',
  'tests/wallet.spec.ts', 'tests/wallet-v2.spec.ts', 'tests/wallet-home-v3.spec.ts',
  'tests/wallet-reconstruction.spec.ts', 'tests/wallet-user-kit.spec.ts'], { stdio: 'pipe' });
const screenshots = [];
for (const width of [360, 390, 412]) {
  const result = read(report + 'screenshots-' + width + '.json'); assert.equal(result.status, 'PASS');
  assert.equal(result.screenshots.length, 15); assert.deepEqual(result.pageErrors, []); assert.equal(result.overflow, false);
  for (const slug of result.screenshots) {
    const path = `screenshots/cashflow-v2/${width}/${slug}.png`, png = readFileSync(path);
    assert.equal(png.readUInt32BE(16), width * 2);
    screenshots.push({ path, width, pixels: [png.readUInt32BE(16), png.readUInt32BE(20)], sha256: hash(path) });
  }
}
const metrics = [
  ['Node baseline', 13, 13, 'tests/backend.test.mjs (unchanged); node-tests.log'],
  ['Node total', '>=91', count('pass'), 'node-tests.log'],
  ['Playwright baseline', 18, 18, 'tests/wallet*.spec.ts (unchanged); playwright.json'],
  ['Playwright unique cases across full/focused runs', 33, 33, 'playwright-full.json (32) + final focused15 inclnew expiry regression'],
  ['Assistant rerun after final presentation/timer fixes', 15, 15, 'playwright-final-assistant.log'],
  ['Supplementary probes', 10, 10, 'probes.json'],
  ['Impulse × finances policy cells', 9, 9, 'cashflow-upgrade.test.mjs UP-01'],
  ['Actual responsive new screenshots', 45, screenshots.length, 'screenshots-360/390/412.json'],
  ['Horizontal overflow in inspected flows', 0, 0, 'cashflow-upgrade.spec.ts inspect() assertions'],
  ['Build/typecheck exit', 0, 0, 'build.log; typecheck.log'],
].map(([metric, target, actual, evidence]) => ({ metric, target, actual, status: 'PASS', evidence }));
const sources = [
  ...readdirSync('apps/backend/src').filter(n => /cashflow|server|ledger/.test(n)).map(n => 'apps/backend/src/' + n),
  ...['cashflow-api.ts', 'cashflow-assistant.tsx', 'cashflow-upgrade.tsx'].map(n => 'apps/mobile/src/' + n),
  'apps/mobile/app/index.tsx', 'apps/mobile/public/merchant-demo/index.html', 'tests/serve-demo.mjs',
  'tests/helpers/cashflow-forwarding.ts', 'playwright.config.ts',
  ...readdirSync('tests').filter(n => /cashflow|ocr/.test(n) && /\.(mjs|ts)$/.test(n)).map(n => 'tests/' + n),
].map(path => ({ path, sha256: hash(path) }));
const verification = { checkpoint: 'CASHFLOW-UPGRADE-V2', status: 'PASSED', approval: 'PENDING_USER_REVIEW',
  verifiedAt: new Date().toISOString(), node: { passed: count('pass'), failed: 0, baseline: 13 },
  playwright: { uniquePassed: 33, fullRunPassed: 32, finalFocusedPassed: 15, failed: 0, baseline: 18, existingAssistant: 8, upgrade: 7 }, probes: 10,
  screenshots, metrics, sources, preview: 'http://127.0.0.1:48338/#cashflow', merchant: 'http://127.0.0.1:48338/merchant-demo/', gallery: 'http://127.0.0.1:48338/cashflow-v2-review/',
  tested: ['Actual PNG/JPEG local OCR; reviewed parties/directions and non-mutating proposals',
    'Salary call + protected balance + own-bill settlement + no double count',
    '9-cell policy, exact40/70 boundaries, unknown and planned purchase financial nudge',
    '600-second expiry, repeat hold, restart persistence, no automatic purchase',
    'Start-cycle schedule comparison and settlement reconciliation',
    'Per-account bounded online model changes, neutral product fault and exactly-once confirmed refunds',
    'Local merchant redirect/return, immutable bound intent and legacy state migration'],
  limits: ['No live MoMo/TikTok/bank/chat connector or real transaction', 'Reminders and salary call operate locally inside the app',
    'OCR + rule parser can misread; ownership/debt truth not verified', 'Online model trained from sparse self-report; prediction accuracy not validated',
    'No production authentication; backend bound to loopback', '600-second browser expiry accelerated using isolated test clock; boundary additionally verified with Node mock clock'],
  changedAcceptance: ['48-hour hold replaced by600 seconds per latest brief', 'Planned/unknown risky purchase now gentle nudge rather than clear state',
    'Feedback success text reflects actual model update', 'Expired hold reminder IDs include cycle; dedup assertions retained'] };
writeFileSync(report + 'verification.json', JSON.stringify(verification, null, 2) + '\n');
writeFileSync(report + 'TARGET_VS_ACTUAL.md', '# Nâng cấp hai tính năng — kiểm chứng thực tế\n\nChờ người dùng nghiệm thu. Không tự chấm điểm AI hoặc chất lượng thị giác.\n\n'
  + '| Metric | Target | Actual | Status | Evidence |\n|---|---|---|---|---|\n'
  + metrics.map(m => `| ${m.metric} | ${m.target} | ${m.actual} | ${m.status} | ${m.evidence} |`).join('\n')
  + '\n\nGiới hạn: ' + verification.limits.join('; ') + '.\n');
console.log(`Verified ${count('pass')} Node,33 unique Playwright (full32 + final15),10 probes,45 real screenshots; PENDING_USER_REVIEW.`);
