import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const json = path => JSON.parse(readFileSync(path, 'utf8'));
const nodeLog = readFileSync('reports/cashflow/node-tests.log', 'utf8');
const count = label => Number(nodeLog.match(new RegExp('\\b' + label + '\\s+(\\d+)'))?.[1]);
const nodeTotal = count('tests');
assert.ok(nodeTotal >= 49 && count('pass') === nodeTotal && count('fail') === 0, 'Node tests must actually pass');
const browser = json('reports/cashflow/playwright.json');
assert.equal(browser.stats.expected, 26);
for (const key of ['unexpected', 'skipped', 'flaky']) assert.equal(browser.stats[key], 0);
assert.deepEqual(browser.errors, []);
const probes = json('reports/cashflow/probes.json');
assert.equal(probes.result, 'PASS'); assert.equal(probes.checks.length, 10);
assert.ok(probes.checks.every(row => row.result === 'PASS'));
const screenshots = json('reports/cashflow/screenshots.json');
assert.equal(screenshots.length, 33);
for (const row of screenshots) {
  const bytes = readFileSync(row.path);
  assert.equal(bytes.readUInt32BE(16), row.width * 2, 'Actual browser PNG at expected device scale');
  assert.equal(createHash('sha256').update(bytes).digest('hex'), row.sha256);
}
for (const width of [360, 390, 412]) {
  const journey = json(`reports/cashflow/browser-${width}.json`);
  assert.equal(journey.shots.length, 11); assert.deepEqual(journey.pageErrors, []);
  assert.equal(journey.actualAfterPurchaseBalance, 550000); assert.equal(journey.actualShortage, 350000);
}
assert.match(readFileSync('reports/cashflow/build.log', 'utf8'), /Exported: dist/);
assert.doesNotMatch(readFileSync('reports/cashflow/typecheck.log', 'utf8'), /error TS\d+/);
const sourcePaths = ['apps/backend/src/ledger.ts', 'apps/backend/src/server.ts',
  ...['types', 'engine', 'errors', 'routes', 'store'].map(name => `apps/backend/src/cashflow-${name}.ts`),
  'apps/mobile/app/index.tsx', 'apps/mobile/src/web-home.tsx', 'apps/mobile/src/assistant-entry.tsx',
  'apps/mobile/src/cashflow-api.ts', 'apps/mobile/src/cashflow-assistant.tsx',
  'tests/cashflow.test.mjs', 'tests/cashflow.spec.ts', 'tests/serve-demo.mjs'];
const source = sourcePaths.map(path => ({ path, sha256: createHash('sha256').update(readFileSync(path)).digest('hex') }));
const metrics = [
  ['Node baseline', 13, 13, 'tests/backend.test.mjs; reports/cashflow/node-tests.log'],
  ['Node feature', nodeTotal - 13, nodeTotal - 13, 'tests/cashflow.test.mjs; reports/cashflow/node-tests.log'],
  ['Playwright baseline', 18, 18, 'reports/cashflow/playwright.json'],
  ['Playwright feature', 8, 8, 'tests/cashflow.spec.ts; reports/cashflow/playwright.json'],
  ['Supplementary probes', 10, 10, 'reports/cashflow/probes.json'],
  ['Actual new screenshots', 33, 33, 'reports/cashflow/screenshots.json; screenshots/cashflow/'],
  ['Horizontal overflow at 360/390/412', 0, 0, 'CASHFLOW actual sample journey assertions'],
  ['Page errors in three screenshot journeys', 0, 0, 'reports/cashflow/browser-{width}.json'],
  ['Build and typecheck exit code', 0, 0, 'reports/cashflow/build.log; reports/cashflow/typecheck.log'],
].map(([metric, target, actual, evidence]) => ({ metric, target, actual, status: 'PASS', evidence }));
const result = { checkpoint: 'CASHFLOW-SAMPLE-V1', status: 'PASSED', approval: 'PENDING_USER_REVIEW',
  verifiedAt: new Date().toISOString(), scope: 'Existing Vi Mam web, synthetic data, local rules and local reminders',
  node: { baseline: 13, feature: nodeTotal - 13, passed: nodeTotal, failed: 0 },
  playwright: { baseline: 18, feature: 8, passed: 26, failed: 0 }, supplementary: { passed: 10, failed: 0 },
  screenshots: 33, widths: [360, 390, 412], metrics, source,
  fixesVerified: ['CORS update/delete preflight', 'Concrete consequence and all three decisions above bottom navigation',
    'Switch exposes aria-checked and 48px target', 'Unknown chat date stays unknown', 'Monthly anchor and recurrence horizon'],
  limits: ['No live model inference or trained personalization', 'No MoMo data access or merchant integration',
    'Reminders delivered locally only; background server required', 'No production authentication or external recipient verification'],
  preview: 'http://127.0.0.1:48338/#cashflow', gallery: 'http://127.0.0.1:48338/cashflow-review/' };
writeFileSync('reports/cashflow/verification.json', JSON.stringify(result, null, 2) + '\n');
writeFileSync('reports/cashflow/TARGET_VS_ACTUAL.md', '# Kiểm chứng bản dữ liệu mẫu\n\n'
  + 'Kiểm chứng tự động đã chạy; chờ người dùng nghiệm thu. Không chấm điểm tương đồng thị giác.\n\n'
  + '| Metric | Target | Actual | Status | Evidence |\n| --- | --- | --- | --- | --- |\n'
  + metrics.map(row => `| ${row.metric} | ${row.target} | ${row.actual} | ${row.status} | ${row.evidence} |`).join('\n')
  + '\n\nPhạm vi chưa có: model AI thật, huấn luyện cá nhân hóa, connector MoMo, thanh toán merchant và gửi nhắc nợ ra ngoài.\n');
console.log(`Verified: ${nodeTotal} Node, 26 Playwright, 10 probes, 33 screenshots. User review remains pending.`);
