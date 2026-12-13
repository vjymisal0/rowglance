import { compareCsv, csvHeaders } from '../src/index.js';
import monday from '../examples/monday.csv';
import tuesday from '../examples/tuesday.csv';

const el = id => document.getElementById(id);
function node(tag, text, cls) {
  const n = document.createElement(tag);
  if (text !== undefined) n.textContent = text;
  if (cls) n.className = cls;
  return n;
}
const initial = JSON.parse(el('payload').textContent);
el('payload').textContent = 'null';
const template = '<!doctype html>\n' + document.documentElement.outerHTML;
const inputs = [el('before'), el('after')];
const sources = [null, null];
const pending = [0, 0];
const pageSize = 40;
let current, rows, filtered, page, filter;
const labels = { changed: 'Changed', added: 'Added', removed: 'Removed', unchanged: 'Unchanged' };

function error(message = '') {
  el('error').textContent = message;
  el('error').hidden = !message;
}
const selected = id => [...el(id).querySelectorAll('input:checked')].map(box => box.value);
function check() {
  const key = selected('keys');
  for (const box of el('ignored').querySelectorAll('input')) {
    box.disabled = key.includes(box.value);
    if (box.disabled) box.checked = false;
  }
  el('compare').disabled = key.length === 0;
  error();
}
function options(id, columns, suggested) {
  el(id).replaceChildren(...columns.map(name => {
    const label = node('label');
    const box = node('input');
    box.type = 'checkbox';
    box.value = name;
    box.checked = name === suggested;
    box.onchange = check;
    label.append(box, node('span', name));
    return label;
  }));
}
function configure() {
  el('compare').disabled = true;
  el('settings').hidden = true;
  error();
  if (!sources.every(Boolean)) return;
  const [a, b] = sources.map(s => s.headers);
  const common = a.filter(name => b.includes(name));
  if (!common.length) return error('No shared columns. Check both header rows.');
  const guess = common.find(h => /^(id|sku|order|email|.*[ _-]id)$/i.test(h));
  options('keys', common, guess);
  options('ignored', [...new Set([...a, ...b])]);
  el('settings').hidden = false;
  check();
}
function showFile(i, title, text) {
  const slot = inputs[i].parentElement;
  slot.classList.toggle('ready', !!sources[i]);
  slot.querySelector('strong').textContent = title ?? (i ? 'Choose the later file' : 'Choose the earlier file');
  slot.querySelector('small').textContent = text ?? 'or drop a CSV or TSV here';
}
async function load(file, i) {
  if (!file) return;
  const version = ++pending[i];
  sources[i] = null;
  showFile(i, file.name, 'Reading…');
  configure();
  try {
    const bytes = await file.arrayBuffer();
    if (version !== pending[i]) return;
    let text;
    try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
    catch { throw new Error('Export as UTF-8 CSV.'); }
    const headers = csvHeaders(text);
    sources[i] = { text, headers, name: file.name };
    showFile(i, file.name, headers.length + ' columns · Click to replace');
    configure();
  } catch (err) {
    if (version !== pending[i]) return;
    showFile(i, file.name, 'Could not load · Click to replace');
    error(file.name + ' — ' + err.message);
  }
}
inputs.forEach((input, i) => {
  const slot = input.parentElement;
  input.onchange = () => {
    load(input.files[0], i);
    input.value = '';
  };
  slot.ondragover = event => { event.preventDefault(); slot.classList.add('drag'); };
  slot.ondragleave = () => slot.classList.remove('drag');
  slot.ondrop = event => {
    event.preventDefault();
    slot.classList.remove('drag');
    load(event.dataTransfer.files[0], i);
  };
});
el('compare').onclick = () => {
  try {
    const result = compareCsv(sources[0].text, sources[1].text, { key: selected('keys'), ignore: selected('ignored') });
    display({ files: sources.map(s => s.name), result });
  } catch (err) { error(err.message); }
};
el('demo').onclick = () => display({
  files: ['monday.csv', 'tuesday.csv'], sample: true,
  result: compareCsv(monday, tuesday, { key: 'Order' })
});
el('reset').onclick = () => {
  inputs.forEach((_, i) => { pending[i]++; sources[i] = null; showFile(i); });
  configure();
  document.querySelector('details').open = false;
  el('report').hidden = true;
  el('setup').hidden = false;
  window.scrollTo(0, 0);
  inputs[0].focus({ preventScroll: true });
};
el('download').onclick = () => {
  const html = template.replace('id="payload">null</script>', () =>
    'id="payload">' + JSON.stringify(current).replaceAll('<', '\\u003c') + '</script>');
  const a = node('a');
  a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
  a.download = 'rowglance-report.html';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
};

function display(data) {
  current = data;
  const { result, files } = data;
  el('setup').hidden = true;
  el('report').hidden = false;
  el('label').textContent = data.sample ? 'SAMPLE ORDERS' : 'CSV COMPARISON';
  el('files').replaceChildren(node('b', files[0]), node('span', '→'), node('b', files[1]),
    node('span', 'Matched by ' + result.key.join(' + ')));
  if (result.ignore.length) el('files').append(node('span', 'Ignored ' + result.ignore.join(', ')));
  el('stats').replaceChildren(...Object.entries(labels).map(([type, label]) => {
    const stat = node('div', undefined, type);
    stat.append(node('span', label), node('strong', result.counts[type].toLocaleString()));
    return stat;
  }));
  const notes = [];
  for (const kind of ['added', 'removed']) {
    const cols = result.columns[kind];
    if (cols.length) notes.push('Columns ' + kind + ': ' + cols.join(', '));
  }
  el('schema').hidden = !notes.length;
  el('schema').textContent = notes.join(' · ') + ' — Only shared columns are compared for edits.';
  rows = ['changed', 'added', 'removed'].flatMap(type => result[type].map(item => ({ type, item })));
  el('tabs').replaceChildren(...['all', 'changed', 'added', 'removed'].map(type => {
    const button = node('button', labels[type] ?? 'All changes');
    button.dataset.type = type;
    button.onclick = () => { filter = type; search(); };
    return button;
  }));
  filter = 'all';
  el('search').value = '';
  search();
  window.scrollTo(0, 0);
}
function search() {
  const q = el('search').value.trim().toLowerCase();
  for (const tab of el('tabs').children) tab.setAttribute('aria-pressed', String(tab.dataset.type === filter));
  filtered = rows.filter(({ type, item }) => {
    if (filter !== 'all' && filter !== type) return false;
    if (!q) return true;
    const values = type === 'changed'
      ? [...Object.values(item.key), ...item.changes.flatMap(c => [c.column, c.before, c.after])]
      : Object.entries(item).flat();
    return values.some(value => value.toLowerCase().includes(q));
  });
  page = 0;
  render();
}
function value(text, cls) {
  return node('span', text === '' ? '(empty)' : text, cls + (text === '' ? ' empty' : ''));
}
function renderRow({ type, item }) {
  const line = node('div', undefined, 'record');
  const isEdit = type === 'changed';
  const record = isEdit ? item.key : item;
  const id = node('div', undefined, 'identity');
  for (const name of current.result.key) id.append(node('span', name), node('b', record[name]));
  const details = node('div', undefined, 'values');
  if (isEdit) {
    for (const { column, before, after } of item.changes) {
      const edit = node('div', undefined, 'edit');
      edit.append(node('span', column), value(before, 'old'), node('span', '→'), value(after, 'new'));
      details.append(edit);
    }
  } else {
    for (const [name, cell] of Object.entries(item)) {
      if (current.result.key.includes(name)) continue;
      const field = node('div', undefined, 'field');
      field.append(node('span', name), value(cell, 'cell'));
      details.append(field);
    }
  }
  line.append(node('span', labels[type], 'badge ' + type), id, details);
  return line;
}
function render() {
  const start = page * pageSize;
  const end = Math.min(start + pageSize, filtered.length);
  el('list').replaceChildren(...filtered.slice(start, end).map(renderRow));
  if (!filtered.length) {
    const message = rows.length ? 'No changes match this filter.' :
      current.result.different ? 'Only column names changed.' : 'No differences found in the compared data.';
    el('list').append(node('p', message, 'message'));
  }
  el('total').textContent = filtered.length ?
    (start + 1) + '–' + end + ' of ' + filtered.length + ' rows' : '0 rows';
  el('prev').disabled = !page;
  el('next').disabled = end >= filtered.length;
  el('prev').parentElement.hidden = filtered.length <= pageSize;
}
el('search').oninput = search;
el('prev').onclick = () => { page--; render(); el('tabs').scrollIntoView(); };
el('next').onclick = () => { page++; render(); el('tabs').scrollIntoView(); };
if (initial) display(initial);
