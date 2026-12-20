// How vertical text really comes out. BROWSER=webkit runs the same tests on Safari's engine.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { chromium, webkit, type Browser, type Page } from 'playwright';
import { verticalCss, verticalHtml, verticalLength } from '../../src/vertical.js';

let browser: Browser;
before(async () => { browser = await (process.env['BROWSER'] === 'webkit' ? webkit : chromium).launch(); });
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
