// How ruby really comes out. BROWSER=webkit runs the same tests on Safari's engine.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { chromium, webkit, type Browser, type Page } from 'playwright';
import { rubyCss, rubyHtml, rubyText } from '../../src/ruby.js';

let browser: Browser;
// A WebKit that needs a wrapper to start (system libraries missing, say): AGATE_WEBKIT=/path/to/it
const WEBKIT_PATH = process.env['BROWSER'] === 'webkit' ? process.env['AGATE_WEBKIT'] : undefined;
before(async () => { browser = await (process.env['BROWSER'] === 'webkit' ? webkit : chromium).launch(WEBKIT_PATH ? { executablePath: WEBKIT_PATH } : {}); });
after(() => browser?.close());

const BRACES = /\{([^{}|]+)\|([^{}]+)\}/;
const TEXT = '古い{活字|かつじ}を組む';

async function open(body: string, css = ''): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 400, height: 400 } });
  await page.setContent(`<!doctype html><html lang="ja"><meta charset="utf-8"><style>${rubyCss} p{margin:0;font:20px/1.8 sans-serif} ${css}</style>${body}</html>`);
  return page;
}

test('the reading is small, over its text, and beside it in vertical text', async () => {
  const at = async (css: string) => {
    const page = await open(`<p>${rubyHtml(TEXT, BRACES)}</p>`, css);
    const found = await page.evaluate(() => {
      const range = document.createRange();
      range.selectNode(document.querySelector('ruby')!.firstChild!);
      const [text, reading] = [range.getBoundingClientRect(), document.querySelector('rt')!.getBoundingClientRect()];
      return { size: parseFloat(getComputedStyle(document.querySelector('rt')!).fontSize), over: text.y - reading.y, beside: reading.x - text.x };
    });
    await page.close();
    return found;
  };
  const flat = await at('');
  assert.equal(flat.size, 10);
  assert.ok(flat.over > 5, `over the text: ${flat.over}`);
  const vertical = await at('p{writing-mode:vertical-rl}');
  assert.ok(vertical.beside > 5, `to the right of the text: ${vertical.beside}`);
});

test('lines do not get further apart when there is room for the reading between them', async () => {
  const page = await open(`<p>${rubyHtml(TEXT, BRACES)}<br>二行目</p><p>${rubyText(TEXT, BRACES)}<br>二行目</p>`);
  const [ruby, plain] = await page.locator('p').evaluateAll((all) => all.map((p) => p.getBoundingClientRect().height));
  assert.equal(ruby, plain);
  await page.close();
});

test('the reading takes neither the tracking nor the leading of the text', async () => {
  const page = await open(`<p>${rubyHtml(TEXT, BRACES)}</p>`, 'p{letter-spacing:4px}');
  assert.deepEqual(await page.locator('rt').evaluate((el) => {
    const { letterSpacing, lineHeight } = getComputedStyle(el);
    return [letterSpacing === '0px' || letterSpacing === 'normal', lineHeight];
  }), [true, '10px']);
  await page.close();
});

test('copying leaves the reading out', async () => {
  const page = await open(`<p>${rubyHtml(TEXT, BRACES)}</p>`);
  // Pressed, not asked for by script: user-select is about what a person selects.
  await page.locator('p').click({ clickCount: 3 });
  assert.equal((await page.evaluate(() => getSelection()!.toString())).trim(), rubyText(TEXT, BRACES));
  await page.close();
});
