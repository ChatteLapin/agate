// How vertical text really comes out. BROWSER=webkit runs the same tests on Safari's engine.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { chromium, webkit, type Browser, type Page } from 'playwright';
import { verticalCss, verticalHtml, verticalLength } from '../../src/vertical.js';

let browser: Browser;
before(async () => { browser = await (process.env['BROWSER'] === 'webkit' ? webkit : chromium).launch(); });
after(() => browser?.close());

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
  near((await box(page, '.agate-upright')).height, 2 * SIZE, SIZE * 0.5, 'JR');
  near((await box(page, '.agate-combine')).height, SIZE, SIZE * 0.25, '24');
  near((await box(page, 'a')).height, 7 * SIZE, SIZE * 0.7, 'the whole text');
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
  assert.equal(await page.getByRole('link', { name: text, exact: true }).count(), 1);
  await page.close();
});

test('verticalLength is close to the real length', async () => {
  for (const text of ['JR架空24時間', 'ABC Store 架空店', '2026年12月5日', '架空の店（案内）', '架空(案内)の店!']) {
    const page = await open(text);
    const real = (await box(page, 'a')).height / SIZE;
    near(verticalLength(text), real, real * 0.15, text);
    await page.close();
  }
});
