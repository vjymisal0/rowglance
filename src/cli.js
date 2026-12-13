#!/usr/bin/env node
import { readFile, writeFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { parseArgs, stripVTControlCharacters } from 'node:util';
import { compareCsv } from './index.js';

const help = [
  'Rowglance · compare two UTF-8 CSV or TSV exports',
  '',
  '  rowglance before.csv after.csv --key id [options]',
  '  rowglance --app compare.html',
  '',
  '  -k, --key NAME      Row identifier. Repeat for a composite key.',
  '  -i, --ignore NAME   Exclude a column. Repeat for more columns.',
  '  -d, --delimiter D   comma, semicolon or tab. Default is automatic.',
  '  -o, --html FILE     Create an offline report in a new HTML file.',
  '      --app FILE      Create a standalone browser tool without data.',
  '      --json          Print the full comparison as JSON.',
  '      --check         Exit 1 if different. Errors always exit 2.',
  '  -h, --help          Print help.'
].join('\n');

async function loadCsv(path) {
  const bytes = await readFile(path);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new Error(basename(path) + ' is not UTF-8. Export as UTF-8 CSV.');
  }
}

async function save(path, data) {
  if (!/\.html?$/i.test(path)) throw new Error('Choose an output name ending in .html or .htm.');
  const template = await readFile(new URL('../dist/rowglance.html', import.meta.url), 'utf8');
  const html = data ? template.replace('id="payload">null</script>', () =>
    'id="payload">' + JSON.stringify(data).replaceAll('<', '\\u003c') + '</script>') : template;
  await writeFile(path, html, { flag: 'wx' });
}

async function main() {
  const { values: flags, positionals: files } = parseArgs({
    allowPositionals: true,
    options: {
      key: { type: 'string', short: 'k', multiple: true },
      ignore: { type: 'string', short: 'i', multiple: true },
      delimiter: { type: 'string', short: 'd' },
      html: { type: 'string', short: 'o' },
      app: { type: 'string' },
      check: { type: 'boolean' },
      json: { type: 'boolean' },
      help: { type: 'boolean', short: 'h' }
    }
  });
  if (flags.help || !process.argv.slice(2).length) return console.log(help);
  if (flags.app !== undefined) {
    if (files.length || Object.keys(flags).length > 1) throw new Error('Use --app alone with an output file.');
    await save(flags.app);
    return console.log('Open the new HTML file in your browser to compare two exports.');
  }
  if (files.length !== 2 || !flags.key) throw new Error('Usage: rowglance before.csv after.csv --key id');
  const delimiters = new Map([['comma', ','], ['tab', '\t'], ['semicolon', ';']]);
  if (flags.delimiter !== undefined && !delimiters.has(flags.delimiter)) {
    throw new Error('Use comma, semicolon or tab for --delimiter.');
  }
  const [before, after] = await Promise.all(files.map(loadCsv));
  const result = compareCsv(before, after, { ...flags, delimiter: delimiters.get(flags.delimiter) });
  if (flags.html !== undefined) await save(flags.html, { result, files: files.map(f => basename(f)) });
  if (flags.json) console.log(JSON.stringify(result, null, 2));
  else {
    const { changed, added, removed, unchanged } = result.counts;
    console.log(changed + ' changed · ' + added + ' added · ' + removed + ' removed · ' + unchanged + ' unchanged');
    for (const [kind, columns] of Object.entries(result.columns)) {
      if (columns.length) console.log('Columns ' + kind + ': ' + JSON.stringify(columns));
    }
    if (flags.html) console.log('Report saved to ' + JSON.stringify(flags.html));
    else if (result.different) console.log('Use --html report.html or --json to view details.');
  }
  if (flags.check && result.different) process.exitCode = 1;
}

main().catch(error => {
  console.error('rowglance: ' + stripVTControlCharacters(error.message).replace(/[\x00-\x1f]/g, ' '));
  process.exitCode = 2;
});
