import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const temp = await mkdtemp(join(tmpdir(), 'rowglance-browser-'));
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 870 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', req => { if (/^https?:/.test(req.url())) errors.push(req.url()); });
  page.setDefaultTimeout(4000);
  const go = path => page.goto(pathToFileURL(resolve(path)).href);
  const capture = async name => {
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    if (process.env.SCREENSHOTS) await page.screenshot({ path: 'dist/' + name + '.png', fullPage: true });
  };
  await go('dist/rowglance.html');
  assert.deepEqual(await page.locator('.support a').evaluateAll(links => links.map(a => a.href)), [
    'https://github.com/sponsors/vjymisal0', 'https://buymeacoffee.com/vjymisal0'
  ]);
  await capture('start');
  await page.click('#demo');
  assert.equal(await page.locator('.record').count(), 6);
  await capture('sample');
  await page.click('[data-type="changed"]');
  assert.equal(await page.locator('.record').count(), 3);
  await page.fill('#search', '1042');
  assert.equal(await page.locator('.record').count(), 1);
  assert.equal(await page.locator('.edit').count(), 2);
  await page.click('#reset');
  await page.setInputFiles('#before', 'examples/monday.csv');
  await page.setInputFiles('#after', 'examples/tuesday.csv');
  await page.click('#compare');
  assert.deepEqual(await page.locator('#stats strong').allTextContents(), ['3', '2', '1', '4']);
  await page.setViewportSize({ width: 375, height: 800 });
  await capture('phone');
  await page.click('#reset');
  await capture('phone-start');
  const upload = (id, content) => page.setInputFiles(id, {
    name: 'export.csv', mimeType: 'text/csv', buffer: Buffer.from(content)
  });
  await upload('#before', 'id,field\n1,a\n1,b');
  await upload('#after', 'id,field\n1,test');
  await page.click('#compare');
  assert.match(await page.innerText('#error'), /duplicate/);
  const unusual = '₹45 <b>sale</b> </script> $&';
  await upload('#before', 'id,field\n1,' + unusual);
  await page.click('#compare');
  assert.equal(await page.innerText('.old'), unusual);
  const download = page.waitForEvent('download');
  await page.click('#download');
  const report = join(temp, 'saved.html');
  await (await download).saveAs(report);
  await go(report);
  assert.equal(await page.innerText('.old'), unusual);
  await page.click('#reset');
  await upload('#before', 'id,field\n');
  await upload('#after', 'id,field\n' + Array.from({ length: 45 }, (_, i) => i + ',x').join('\n'));
  await page.click('#compare');
  await page.click('#next');
  assert.equal(await page.locator('.record').count(), 5);
  if (process.argv[2]) {
    await go(process.argv[2]);
    assert.equal(await page.locator('.record').count(), 6);
  }
  assert.deepEqual(errors, []);
  console.log('Browser checks passed.');
} finally {
  await browser.close();
  await rm(temp, { recursive: true, force: true });
}
