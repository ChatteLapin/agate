// How vertical text really comes out. BROWSER=webkit runs the same tests on Safari's engine.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { chromium, webkit, type Browser, type Page } from 'playwright';
import { verticalCss, verticalHtml, verticalLength } from '../../src/vertical.js';

let browser: Browser;
// A WebKit that needs a wrapper to start (system libraries missing, say): AGATE_WEBKIT=/path/to/it
const WEBKIT_PATH = process.env['BROWSER'] === 'webkit' ? process.env['AGATE_WEBKIT'] : undefined;
before(async () => { browser = await (process.env['BROWSER'] === 'webkit' ? webkit : chromium).launch(WEBKIT_PATH ? { executablePath: WEBKIT_PATH } : {}); });
after(() => browser?.close());

// Playwright's WebKit on Linux gives standing letters the length they have on their side. Safari does not.
const WEBKIT = process.env['BROWSER'] === 'webkit';
const STANDS = !WEBKIT || process.platform === 'darwin';
const SIZE = 40;
// Some fonts have no usable vertical metrics; these two do, and CI has both.
const FONT = 'IPAGothic, "Unifont-JP", sans-serif';
async function open(text: string): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 300, height: 900 } });
  await page.setContent(`<!doctype html><html lang="ja"><meta charset="utf-8"><style>${verticalCss}
    a{display:inline-block;writing-mode:vertical-rl;font:${SIZE}px/1.5 ${FONT};white-space:nowrap}</style><a href="#">${verticalHtml(text)}</a></html>`);
  return page;
}
const box = async (page: Page, selector: string) => (await page.locator(selector).boundingBox())!;
const near = (actual: number, want: number, slack: number, what: string) => assert.ok(Math.abs(actual - want) <= slack, `${what}: ${actual}, wanted about ${want}`);

test('capitals stand one under another, two digits take one cell', async () => {
  const page = await open('JR架空24時間');
  if (STANDS) near((await box(page, '.agate-upright')).height, 2 * SIZE, SIZE * 0.5, 'JR');
  near((await box(page, '.agate-combine')).height, SIZE, SIZE * 0.25, '24');
  await page.close();
});

test('the box around the text is as long as the text', async () => {
  const page = await open('24架空!?24時間');
  near((await box(page, 'a')).height, 7 * SIZE, 1, 'the box');
  await page.close();
});

test('a line does not start with a comma after two digits', { skip: WEBKIT && 'known: see verticalCss' }, async () => {
  const page = await open('架空架24、架空');
  await page.addStyleTag({ content: `a{white-space:normal!important;height:${4 * SIZE}px}` });
  const comma = await page.evaluate<number>(`(() => { const n = document.querySelector('.agate-combine').nextSibling, r = document.createRange(); r.setStart(n, 0); r.setEnd(n, 1); return r.getBoundingClientRect().x; })()`);
  assert.equal(Math.round(comma), Math.round((await box(page, '.agate-combine')).x));
  await page.close();
});

test('half-width brackets take about the room of full-width ones', async () => {
  const half = await open('架空(案内)の店');
  const full = await open('架空（案内）の店');
  near((await box(half, 'a')).height, (await box(full, 'a')).height, SIZE * 0.5, 'the line');
  await Promise.all([half.close(), full.close()]);
});

test('copied text and the accessible name are the text itself', async () => {
  const text = 'JR架空24時間(A4)第3回!?（案内）';
  const page = await open(text);
  assert.equal(await page.evaluate(() => { getSelection()!.selectAllChildren(document.querySelector('a')!); return getSelection()!.toString(); }), text);
  // Around a box some browsers put a space into the name; the characters must be the same.
  const snapshot = await page.locator('a').ariaSnapshot();
  assert.ok(snapshot.replace(/\s/g, '').includes(text), snapshot);
  await page.close();
});

test('verticalLength is close to the real length', async () => {
  for (const text of [...(STANDS ? ['JR架空24時間', '2026年12月5日', '架空(案内)の店!'] : []), '架空24時間', 'ABC Store 架空店', '架空の店（案内）', '架空(案内)の店']) {
    const page = await open(text);
    const real = (await box(page, 'a')).height / SIZE;
    near(verticalLength(text), real, real * 0.15, text);
    await page.close();
  }
});

// A web font for Latin only, as Google Fonts serves them: it arrives after the first layout.
const LATIN = readFileSync(join(import.meta.dirname, '../fixtures/shippori-mincho-b1-latin-400-normal.woff2'));
async function inkOffset(className: string): Promise<number> {
  const page = await browser.newPage({ viewport: { width: 300, height: 600 } });
  await page.route('http://fonts.test/**', (route) => {
    if (route.request().url().endsWith('.woff2')) return route.fulfill({ contentType: 'font/woff2', body: LATIN });
    return route.fulfill({ contentType: 'text/html; charset=utf-8', body: `<!doctype html><html lang="ja"><meta charset="utf-8"><style>${verticalCss}
      @font-face{font-family:W;src:url(/latin.woff2);unicode-range:U+0000-00FF}
      body{margin:0}p{margin:20px;writing-mode:vertical-rl;font:80px/1.5 W,${FONT}}</style><p class="${className}">${verticalHtml('店24店')}</p></html>` });
  });
  await page.goto('http://fonts.test/');
  await page.evaluate('document.fonts.ready');
  await page.waitForTimeout(200);
  const line = await page.evaluate<number[]>(`(() => { const p = document.querySelector('p').getBoundingClientRect(), c = document.querySelector('.agate-combine').getBoundingClientRect(); return [p.x, c.y, p.width, c.height]; })()`);
  const png = await page.screenshot({ clip: { x: line[0]!, y: line[1]!, width: line[2]!, height: line[3]! } });
  // The middle of the ink, against the middle of the line, in em
  const offset = await page.evaluate<number>(`(async () => {
    const img = new Image(); img.src = 'data:image/png;base64,${png.toString('base64')}'; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data; let x0 = Infinity, x1 = -1;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4] < 128) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
    return ((x0 + x1) / 2 - c.width / 2) / 80;
  })()`);
  await page.close();
  return offset;
}

test('in one-line text two digits stay in the middle, also with a web font', async () => {
  near(await inkOffset('agate-one-line'), 0, 0.06, 'off the middle');
});

test('known: in text that may wrap, Chromium leaves the digits off the middle with a web font', { skip: WEBKIT && 'Safari always uses the box' }, async () => {
  // If this starts to fail, Chromium has fixed it: drop the note in the README.
  assert.ok(Math.abs(await inkOffset('')) > 0.1);
});
