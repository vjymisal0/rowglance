import test from 'node:test';
import assert from 'node:assert/strict';
import { compareCsv, csvHeaders } from 'rowglance';

const diff = (before, after, options = {}) => compareCsv(before, after, { key: 'id', ...options });

test('classifies by key even when row and column order change', () => {
  const result = diff('id,name,qty\n01,A,2\n1,B,3\n3,C,5', 'qty,id,name\n3,1,B\n4,01,A\n7,4,D');
  assert.deepEqual(result.counts, { changed: 1, added: 1, removed: 1, unchanged: 1 });
  assert.deepEqual(result.changed, [{ key: { id: '01' }, changes: [{ column: 'qty', before: '2', after: '4' }] }]);
  assert.deepEqual(result.added, [{ qty: '7', id: '4', name: 'D' }]);
  assert.deepEqual(result.removed, [{ id: '3', name: 'C', qty: '5' }]);
});

test('supports BOM, quoted delimiters, newlines, escaped quotes, Unicode and tab-separated files', () => {
  const a = '\uFEFF id ;"name,with,commas"\r\nx;"Café\r\n""Tea"""\r\n';
  const b = 'id\tname,with,commas\nx\t"Chai"';
  assert.deepEqual(csvHeaders(a), ['id', 'name,with,commas']);
  const edits = diff(a, b, { delimiter: undefined });
  assert.equal(edits.changed[0].changes[0].before, 'Café\r\n"Tea"');
  assert.equal(edits.changed[0].changes[0].after, 'Chai');
});

test('handles mixed separators in headers with an explicit override', () => {
  assert.deepEqual(csvHeaders('id\tlast,name\nx\tTea', '\t'), ['id', 'last,name']);
});

test('preserves significant whitespace and empty values', () => {
  const r = diff('id,t\n1, \n2,', 'id,t\n1,\n2,0');
  assert.equal(r.changed[0].changes[0].before, ' ');
  assert.equal(r.changed[1].changes[0].before, '');
});

test('composite keys have unambiguous boundaries', () => {
  const a = 'id,site\nx|y,z\nx,y|z';
  assert.equal(diff(a, a, { key: ['id', 'site'] }).counts.unchanged, 2);
});

test('reports schema separately from changed cells and works for header-only inputs', () => {
  const r = diff('id,old\n1,a', 'id,new\n1,b');
  assert.deepEqual(r.columns, { added: ['new'], removed: ['old'] });
  assert.equal(r.counts.unchanged, 1);
  assert.equal(diff('id', 'id,new').different, true);
  assert.equal(diff('id', 'id').different, false);
});

test('excludes ignored fields even on new rows', () => {
  const r = diff('id,stamp\n1,a', 'id,stamp\n1,b\n2,c', { ignore: 'stamp' });
  assert.equal(r.counts.changed, 0);
  assert.deepEqual(r.added, [{ id: '2' }]);
});

test('handles headers that are also JavaScript property names', () => {
  const r = diff('__proto__,constructor\n1,x', '__proto__,constructor\n1,y', { key: '__proto__' });
  assert.equal(r.changed[0].key.__proto__, '1');
  assert.equal(r.changed[0].changes[0].after, 'y');
});

test('requires complete, unique keys on both sides', () => {
  assert.throws(() => diff('id\nx\nx', 'id'), /Before.*duplicate.*row 2/);
  assert.throws(() => diff('id', 'id,k\n ,x'), /After.*blank.*row 1/);
  assert.throws(() => diff('id', 'name'), /After.*missing key/);
  assert.throws(() => compareCsv('id', 'id'), /at least one/);
  assert.throws(() => diff('id', 'id', { ignore: 'id' }), /Cannot ignore/);
  assert.throws(() => diff('id', 'id', { ignore: 'oops' }), /Unknown ignored/);
});

test('rejects invalid headers and malformed CSV', () => {
  for (const text of ['', 'id,', 'id,id', 'id,x\n1', 'id\n"unclosed', 'id\0']) {
    assert.throws(() => diff(text, 'id'));
  }
});

test('mixed line endings do not change values or rows', () => {
  const clean = 'id,t\n1,a\n2,b\n3,c';
  for (const mixed of [
    'id,t\n1,a\r\n2,b\r\n3,c\r\n',
    'id,t\r\n1,a\n2,b\r\n3,c\n',
    'id,t\n1,a\n\r\n2,b\r\n\n3,c',
    'id,t\r1,a\r\n2,b\n3,c\r',
    'id,t\r1,a\r2,b\r3,c'
  ]) {
    for (const delimiter of [undefined, ',']) {
      assert.equal(diff(mixed, clean, { delimiter }).counts.unchanged, 3, JSON.stringify(mixed));
      assert.equal(diff(clean, mixed, { delimiter }).different, false, JSON.stringify(mixed));
    }
  }
  assert.deepEqual(csvHeaders('id,"t"\n1,"a"\r\n'), ['id', 't']);
});

test('keeps line breaks inside quoted cells, whatever ends the rows', () => {
  for (const end of ['\n', '\r\n', '\r']) {
    for (const inner of ['\n', '\r\n', '\r']) {
      const text = ['"id","a' + inner + 'b"', '1,"x' + inner + 'y"', '2,z', ''].join(end);
      assert.deepEqual(csvHeaders(text), ['id', 'a' + inner + 'b']);
      const r = diff(text, '"id","a' + inner + 'b"\n1,q\n2,z\r\n');
      assert.equal(r.changed[0].changes[0].before, 'x' + inner + 'y');
      assert.equal(r.counts.unchanged, 1);
    }
  }
});
