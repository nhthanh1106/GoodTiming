import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const root = 'reports/main-review/';
const read = path => readFileSync(path, 'utf8');
const node = read(root + 'node.log');
assert.match(node, /tests 91/); assert.match(node, /pass 91/); assert.match(node, /fail 0/);
const browserLog = read(root + 'browser.log');
const start = browserLog.search(/\r?\n\{/);
assert.ok(start >= 0, 'Playwright JSON report must be present');
const browser = JSON.parse(browserLog.slice(start).trimStart());
assert.equal(browser.stats.expected, 35);
for (const key of ['unexpected', 'skipped', 'flaky']) assert.equal(browser.stats[key], 0);
assert.deepEqual(browser.errors, []);
writeFileSync(root + 'browser.json', JSON.stringify(browser, null, 2) + '\n');
const probes = JSON.parse(read(root + 'probes.json'));
assert.equal(probes.result, 'PASS'); assert.equal(probes.checks.length, 10);
assert.ok(probes.checks.every(row => row.result === 'PASS'));
assert.match(read(root + 'build.log'), /Exported: dist/);
assert.doesNotMatch(read(root + 'typecheck.log'), /error TS\d+/);
assert.match(read(root + 'spec.log'), /PASS traceability for 5 requirements/);
execFileSync('git', ['diff', '--exit-code', '9781e7f', '--', 'tests/backend.test.mjs', 'tests/wallet.spec.ts',
  'tests/wallet-v2.spec.ts', 'tests/wallet-home-v3.spec.ts', 'tests/wallet-reconstruction.spec.ts', 'tests/wallet-user-kit.spec.ts']);
const paths = execFileSync('git', ['ls-files', 'apps', 'tests', 'scripts', 'specs', 'package.json', 'package-lock.json', 'playwright.config.ts'], { encoding: 'utf8' }).trim().split(/\r?\n/)
  .filter(path => /\.(?:ts|tsx|mjs|json|sql|yaml|html)$/.test(path));
const sources = paths.map(path => ({ path, sha256: createHash('sha256').update(readFileSync(path)).digest('hex') }));
const finding = (id, claim, location, method) => ({ id, label: 'RUNTIME_OBSERVED', claim,
  source: location.split(':')[0], artifactHash: sources.find(row => row.path === location.split(':')[0])?.sha256,
  location, confidence: 'HIGH', limitation: 'Verified local synthetic web scenario; not a production integration.',
  verificationMethod: method, status: 'PASSED' });
const result = { status: 'PASSED', reviewedOn: '2026-12-03', scope: 'Local synthetic web: Cashflow calendar and Handbrake',
  nodePassed: 91, browserPassed: 35, probesPassed: 10, buildExitCode: 0, typecheckExitCode: 0, specExitCode: 0,
  baselineAssertionsUnchanged: true, publicationAuthorized: true, targetBranch: 'main',
  findings: [finding('MAIN-001', 'Unlock previously sent an invalid ISO timestamp request key; epoch-based key now releases funds without changing wallet total.',
    'apps/mobile/src/cashflow-upgrade.tsx:96', 'tests/cashflow-release.spec.ts:6; real browser click plus ledger assertions and reload'),
    finding('MAIN-002', 'Merchant previously hardcoded API port 43933; runtime configuration now uses the actual preview API.',
      'apps/mobile/public/merchant-demo/index.html:11', 'tests/cashflow-release.spec.ts:24; no request forwarding; actual merchant cancel/return flow')],
  limitations: ['Synthetic data and loopback backend; no live financial/chat connectors or production authentication.',
    'OCR needs human review; personalized model prediction accuracy is unvalidated.',
    'Ten-minute expiry tested with isolated clocks, not continuous ten-minute observation.',
    'Initial browser run had 2 failures while build files were being replaced; final 35-test run used an unchanged build.'], sources };
assert.ok(result.findings.every(row => row.artifactHash));
writeFileSync(root + 'verification.json', JSON.stringify(result, null, 2) + '\n');
console.log('PASS: 91 Node, 35 browser, 10 probes, build/typecheck/spec; baseline assertions unchanged.');
