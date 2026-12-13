import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const read = path => readFile(path, 'utf8');
const { outputFiles } = await build({
  entryPoints: ['web/app.js'],
  write: false,
  bundle: true,
  minify: true,
  target: 'es2021',
  alias: { 'csv-parse/sync': 'csv-parse/browser/esm/sync' },
  loader: { '.csv': 'text' }
});
const license = await read('node_modules/csv-parse/LICENSE');
const css = await read('web/style.css');
const html = (await read('web/index.html'))
  .replace('/*STYLE*/', () => css)
  .replace('/*SCRIPT*/', () => outputFiles[0].text)
  .replace('<!--LICENSE-->', () => '<!-- csv-parse\n' + license + '\n-->');
await mkdir('dist', { recursive: true });
await writeFile('dist/rowglance.html', html);
await writeFile('THIRD-PARTY.txt', 'csv-parse\n' + license);
