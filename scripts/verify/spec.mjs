import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import SwaggerParser from '@apidevtools/swagger-parser';

const api = await SwaggerParser.validate('specs/openapi.yaml');
assert.deepEqual(Object.keys(api.paths).sort(), [
  '/accounts', '/accounts/{account}/history', '/health', '/reset', '/transfers', '/transfers/{id}',
]);
console.log('PASS OpenAPI, six paths');
const db = new DatabaseSync(':memory:');
try {
  db.exec(readFileSync('specs/database-schema.sql', 'utf8'));
  assert.deepEqual(db.prepare("SELECT name FROM sqlite_schema WHERE type = 'table' ORDER BY name").all().map(row => row.name), ['accounts', 'transfers']);
  assert.throws(() => db.exec("INSERT INTO accounts VALUES ('A', 'A', -1)"), /CHECK/);
} finally { db.close(); }
console.log('PASS SQLite schema and non-negative balance constraint');
const matrix = JSON.parse(readFileSync('specs/traceability-matrix.json', 'utf8'));
const tests = ['tests/backend.test.mjs', 'tests/wallet.spec.ts'].map(path => readFileSync(path, 'utf8')).join('\n');
assert.equal(new Set(matrix.map(row => row.id)).size, matrix.length);
for (const row of matrix) {
  assert.ok(row.requirement && row.basis && row.implementation.length && row.tests.length);
  for (const path of row.implementation) assert.ok(existsSync(path), path);
  for (const id of row.tests) assert.ok(tests.includes(id), id);
}
console.log('PASS traceability for ' + matrix.length + ' requirements');
