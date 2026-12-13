import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';

function run(...args) {
  return spawnSync(process.execPath, ['src/cli.js', ...args], { encoding: 'utf8' });
}
const files = ['examples/monday.csv', 'examples/tuesday.csv', '-k', 'Order'];

test('supports machine-readable output and distinct exit statuses', () => {
  const r = run(...files, '--json', '--check');
  assert.equal(r.status, 1);
  assert.deepEqual(JSON.parse(r.stdout).counts, { changed: 3, added: 2, removed: 1, unchanged: 4 });
  assert.equal(run(...files).status, 0);
  assert.equal(run(files[0], files[0], '-k', 'Order', '--check').status, 0);
  assert.equal(run(...files, '--ignore', 'Order').status, 2);
});

test('generates reusable app and report files, preserving existing files and literal values', t => {
  const dir = mkdtempSync(join(tmpdir(), 'rowglance-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const before = join(dir, 'before.csv'), after = join(dir, 'after.csv');
  const report = join(dir, 'output.html');
  const value = '₹12 </script> $&';
  writeFileSync(before, 'id,total\n1,' + value + '\n2,unchanged-private-cell');
  writeFileSync(after, 'id,total\n1,15\n2,unchanged-private-cell');
  assert.equal(run(before, after, '-k', 'id', '--html', report).status, 0);
  const text = readFileSync(report, 'utf8');
  assert.ok(!text.includes(value) && !text.includes('unchanged-private-cell'));
  const data = JSON.parse(text.match(/id="payload">(.+?)<\/script>/)[1]);
  assert.equal(data.result.changed[0].changes[0].before, value);
  assert.equal(run('--app', report).status, 2);
  assert.equal(readFileSync(report, 'utf8'), text);
  assert.equal(run('--app', join(dir, 'app.html')).status, 0);
  writeFileSync(before, Buffer.from([0xff]));
  assert.equal(run(before, after, '-k', 'id').status, 2);
});
