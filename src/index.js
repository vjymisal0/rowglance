import { parse } from 'csv-parse/sync';

function detectDelimiter(text) {
  const separators = [',', ';', '\t'];
  const sample = [];
  let counts = [0, 0, 0], nonempty = false;
  let quoted = false;
  for (const char of text.replace(/^\uFEFF/, '')) {
    if (char === '"') quoted = !quoted;
    if (!quoted && (char === '\r' || char === '\n')) {
      if (nonempty) sample.push(counts);
      if (sample.length === 10) break;
      counts = [0, 0, 0];
      nonempty = false;
      continue;
    }
    nonempty = true;
    if (quoted) continue;
    const index = separators.indexOf(char);
    if (index !== -1) counts[index]++;
  }
  if (nonempty && sample.length < 10) sample.push(counts);
  const header = sample[0] ?? counts;
  // Prefer a consistent column count. Keep malformed input visible to the strict parser.
  const stable = header.map((n, i) => sample.every(row => row[i] === n) ? n : 0);
  const scores = stable.some(Boolean) ? stable : header;
  return separators[scores.indexOf(Math.max(...scores))];
}

// One file can mix row endings. A lone CR ends a row only in files whose first row ends with one.
function rowEndings(text) {
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '"') quoted = !quoted;
    else if (!quoted && text[i] === '\n') break;
    else if (!quoted && text[i] === '\r') return text[i + 1] === '\n' ? ['\r\n', '\n'] : ['\r\n', '\n', '\r'];
  }
  return ['\r\n', '\n'];
}

function read(text, delimiter, label) {
  if (typeof text !== 'string') throw new TypeError(label + ' must be CSV text.');
  if (text.includes('\0')) throw new Error(label + ' contains binary data. Export as UTF-8 CSV.');
  const sep = delimiter ?? detectDelimiter(text);
  if (![',', ';', '\t'].includes(sep)) throw new Error('Choose comma, semicolon or tab.');
  let records;
  try {
    records = parse(text, { delimiter: sep, record_delimiter: rowEndings(text), bom: true, skip_empty_lines: true });
  } catch (error) {
    throw new Error(label + ': invalid CSV near line ' + (error.lines ?? '?') +
      '. Check quoting and column counts.', { cause: error });
  }
  const headers = records.shift()?.map(h => h.trim());
  if (!headers || headers.some(h => !h)) throw new Error(label + ' needs nonempty column names.');
  if (new Set(headers).size !== headers.length) throw new Error(label + ' has duplicate column names.');
  return { headers, records, label };
}

export function csvHeaders(text, delimiter) {
  return read(text, delimiter, 'File').headers;
}

function names(value, option) {
  const list = Array.isArray(value) ? value : [value];
  if (list.some(v => typeof v !== 'string' || !v.trim()) || new Set(list).size !== list.length) {
    throw new Error('Supply distinct column names for ' + option + '.');
  }
  return [...list];
}

function index(table, key, ignore) {
  const result = new Map();
  const indices = key.map(name => table.headers.indexOf(name));
  const fields = table.headers.flatMap((name, i) => ignore.includes(name) ? [] : [[name, i]]);
  for (const [i, cells] of table.records.entries()) {
    const values = indices.map(j => cells[j]);
    const id = JSON.stringify(values);
    if (values.some(v => !v.trim()) || result.has(id)) {
      const issue = result.has(id) ? 'duplicate' : 'blank';
      throw new Error(table.label + ' has a ' + issue + ' key at data row ' + (i + 1) +
        '. Choose columns that uniquely identify every row.');
    }
    result.set(id, Object.fromEntries(fields.map(([name, j]) => [name, cells[j]])));
  }
  return result;
}

export function compareCsv(before, after, options = {}) {
  const key = names(options.key ?? [], 'key');
  if (!key.length) throw new Error('Choose at least one key column.');
  const ignore = names(options.ignore ?? [], 'ignore');
  const old = read(before, options.delimiter, 'Before');
  const next = read(after, options.delimiter, 'After');
  for (const name of key) {
    for (const table of [old, next]) {
      if (!table.headers.includes(name)) throw new Error(table.label + ' is missing key column "' + name + '".');
    }
    if (ignore.includes(name)) throw new Error('Cannot ignore a key column.');
  }
  for (const name of ignore) {
    if (!old.headers.includes(name) && !next.headers.includes(name)) {
      throw new Error('Unknown ignored column "' + name + '".');
    }
  }
  const visible = table => table.headers.filter(h => !ignore.includes(h));
  const left = visible(old), right = visible(next);
  const columns = {
    added: right.filter(h => !left.includes(h)),
    removed: left.filter(h => !right.includes(h))
  };
  const common = left.filter(h => right.includes(h) && !key.includes(h));
  const a = index(old, key, ignore), b = index(next, key, ignore);
  const added = [], removed = [], changed = [];
  let unchanged = 0;
  for (const [id, row] of b) {
    const previous = a.get(id);
    if (!previous) {
      added.push(row);
      continue;
    }
    const changes = common.filter(h => previous[h] !== row[h]).map(column => ({
      column, before: previous[column], after: row[column]
    }));
    if (changes.length) changed.push({
      key: Object.fromEntries(key.map(k => [k, row[k]])), changes
    });
    else unchanged++;
  }
  for (const [id, row] of a) if (!b.has(id)) removed.push(row);
  const counts = { added: added.length, removed: removed.length, changed: changed.length, unchanged };
  const different = !!(counts.added || counts.removed || counts.changed || columns.added.length || columns.removed.length);
  return { different, key, ignore, counts, columns, changed, added, removed };
}
