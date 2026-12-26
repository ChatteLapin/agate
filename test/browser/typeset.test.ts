// typeset.css in a real browser. BROWSER=webkit runs the same tests on Safari's engine.
// How it looks is for the specimen (npm run specimen); these check what is set, and who wins.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { chromium, webkit, type Browser, type Page } from 'playwright';

const CSS = readFileSync(join(import.meta.dirname, '../../dist/typeset.css'), 'utf8');
// A WebKit that needs a wrapper to start (system libraries missing, say): AGATE_WEBKIT=/path/to/it
const WEBKIT_PATH = process.env['BROWSER'] === 'webkit' ? process.env['AGATE_WEBKIT'] : undefined;
let browser: Browser;
before(async () => { browser = await (process.env['BROWSER'] === 'webkit' ? webkit : chromium).launch(WEBKIT_PATH ? { executablePath: WEBKIT_PATH } : {}); });
after(() => browser?.close());

async function open(body: string, yours = '', lang = 'ja'): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 600, height: 600 } });
  await page.setContent(`<!doctype html><html lang="${lang}"><meta charset="utf-8"><style>${CSS}</style><style>html{font-size:16px}${yours}</style><body>${body}</body></html>`);
  return page;
}
const style = (page: Page, selector: string, property: string) =>
  page.evaluate(([s, p]) => getComputedStyle(document.querySelector(s!)!).getPropertyValue(p!), [selector, property]);
const px = (value: string) => (value === 'normal' ? 0 : parseFloat(value));
const near = (actual: number, want: number, what: string) => assert.ok(Math.abs(actual - want) < 0.05, `${what}: ${actual}, wanted ${want}`);

test('nothing changes outside a mark', async () => {
  const page = await open('<p id="out">本文</p><div data-agate-typeset="prose"><p id="in">本文</p></div>');
  assert.equal(await style(page, '#out', 'line-height'), 'normal');
  assert.equal(await style(page, 'body', 'line-break'), 'auto');
  near(px(await style(page, '#in', 'line-height')), 1.8 * 16, 'line-height in prose at 16px');
  near(px(await style(page, '#in', 'letter-spacing')), 0.025 * 16, 'letter-spacing in prose at 16px');
  assert.equal(await style(page, '#in', 'line-break'), 'strict');
  await page.close();
});

test('text sets the marked element itself', async () => {
  const page = await open('<div id="t" data-agate-typeset="text">divにじかに入れた文章</div>');
  near(px(await style(page, '#t', 'line-height')), 1.8 * 16, 'line-height');
  assert.equal(await style(page, '#t', 'max-inline-size'), `${38 * 16}px`);
  await page.close();
});

test('a rule in a layer after agate wins too', async () => {
  const page = await open('<div data-agate-typeset="prose"><p id="p">本文</p></div>', '@layer mine { p { line-height: 20px } }');
  assert.equal(await style(page, '#p', 'line-height'), '20px');
  await page.close();
});

test('any rule of yours wins, even one with less specificity', async () => {
  const page = await open('<div data-agate-typeset="prose"><p id="p">本文</p><h1 id="h">見出し</h1></div>', 'p{line-height:20px} h1{letter-spacing:0}');
  assert.equal(await style(page, '#p', 'line-height'), '20px');
  near(px(await style(page, '#h', 'letter-spacing')), 0, 'heading tracking');
  await page.close();
});

test('a knob set further out reaches marks nested inside', async () => {
  const body = '<div data-agate-typeset="prose"><p id="p">本文</p><p id="d" data-agate-typeset="display">大きな一行</p></div>';
  const page = await open(body, ':root{--agate-air:0.5;--agate-head-track:0.25em;--agate-measure:10em}');
  near(px(await style(page, '#p', 'line-height')), 0.9 * 16, 'line-height with --agate-air 0.5');
  near(px(await style(page, '#d', 'letter-spacing')), 0.25 * 16, 'display tracking');
  assert.equal(await style(page, '#p', 'max-inline-size'), '160px');
  await page.close();
});

// Chromium on Linux rounds the letters of a web font to whole pixels, so some gaps open and others close
// (seen on the words of a small poster). Installed fonts are not rounded, so the test brings a font of its own:
// made for it, only boxes, "i" 0.334em wide and "n" 0.642em.
const BOXES = 'd09GMgABAAAAAAE4AAoAAAAAAqwAAADwAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAABmAAPApQTAE2AiQDDAsIAAQgBVoHKBvvAQCeB7bzpITGj26lkP6RQTz8/32/fc65jSM/vNxsgaTTwF80wKjlGUTUjD/tvW3oW57tFQSdPod0wqAKSnoekIKkfOP0p8UGokUGXQa09VofcMGdh0R0pug4ZxdV/AYzGkkAT0dhoiuowRsAYACJwrYS2NZ0zGpCmuhxJNeOL2MBgAKzKCxjDdBACNFaW6qVBC7FtezTV0j/sJcGgeD4+crj2n/zVZ/wcd7f0dvJm4CSIKhhPCGfdD0DAAAqpnooWu0JlCZAAgCgORIgzCBAmjOjRFsQFi13T6t2D/f0qdQH2PKVw5XhmdKGjIudMQAA';
test('letters of a web font are not rounded to whole pixels, in any language', async () => {
  for (const lang of ['en', 'ja']) {
    const page = await open(
      '<div data-agate-typeset="prose"><p><span id="i">iiiiiiiiii</span> <span id="n">nnnnnnnnnn</span></p></div>',
      `@font-face{font-family:Boxes;src:url(data:font/woff2;base64,${BOXES})} span{font:13px Boxes;letter-spacing:0}`,
      lang,
    );
    const [i, n] = await page.evaluate(async () => {
      await document.fonts.load('13px Boxes', 'in');
      return ['#i', '#n'].map((s) => document.querySelector(s)!.getBoundingClientRect().width);
    });
    near(i!, 10 * 0.334 * 13, `${lang}: ten narrow letters`);
    near(n!, 10 * 0.642 * 13, `${lang}: ten wide letters`);
    await page.close();
  }
});

test('English gets its own room and measure', async () => {
  const page = await open('<div data-agate-typeset="prose"><p id="p">Body text</p></div>', '', 'en');
  near(px(await style(page, '#p', 'line-height')), 1.6 * 16, 'line-height');
  near(px(await style(page, '#p', 'letter-spacing')), 0.004 * 16, 'letter-spacing');
  assert.equal(await style(page, '#p', 'max-inline-size'), `${33 * 16}px`);
  await page.close();
});

test('large headings are set tight, small ones are not', async () => {
  const page = await open('<div data-agate-typeset="prose"><h1 id="h1">見出し</h1><h3 id="h3">小見出し</h3></div>');
  assert.match(await style(page, '#h1', 'font-feature-settings'), /palt/);
  assert.doesNotMatch(await style(page, '#h3', 'font-feature-settings'), /palt/);
  await page.close();
});

test('vertical: vpal and vert, never palt, and no tracking inside the pieces /vertical marks', async () => {
  const body = '<h1 id="v" data-agate-typeset="vertical">第<span id="c" class="agate-combine">24</span>回<span id="u" class="agate-upright">A4</span></h1>';
  const page = await open(body);
  assert.equal(await style(page, '#v', 'writing-mode'), 'vertical-rl');
  const features = await style(page, '#v', 'font-feature-settings');
  assert.match(features, /vert/);
  assert.match(features, /vpal/);
  assert.doesNotMatch(features, /palt/);
  near(px(await style(page, '#u', 'letter-spacing')), 0, 'upright letters');
  near(px(await style(page, '#c', 'letter-spacing')), 0, 'two digits across');
  assert.equal(await style(page, '#c', 'font-feature-settings'), 'normal');
  await page.close();
});

test('Japanese emphasis is not slanted', async () => {
  const page = await open('<div data-agate-typeset="prose"><p><em id="e">強調</em>と<dfn id="d">定義</dfn></p><address id="a">連絡先</address></div>');
  assert.equal(await style(page, '#e', 'font-style'), 'normal');
  assert.equal(await style(page, '#d', 'font-style'), 'normal');
  assert.equal(await style(page, '#a', 'font-style'), 'normal');
  near(px(await style(page, '#a', 'line-height')), 1.8 * 16, 'address is set as body text');
  await page.close();
});

test('emphasis in a heading is as bold as the heading', async () => {
  const page = await open('<div data-agate-typeset="prose"><h2 id="h">見出しの<em id="e">強調</em></h2><p><strong><em id="s">太字の強調</em></strong></p></div>');
  assert.equal(await style(page, '#e', 'font-weight'), await style(page, '#h', 'font-weight'));
  assert.equal(await style(page, '#s', 'font-weight'), '700');
  await page.close();
});

test('prose: the top header row does not wrap, also after a caption; the first body row under a thead does', async () => {
  const page = await open(`<div data-agate-typeset="prose"><table><caption>表題</caption><colgroup><col></colgroup><tbody><tr><th id="a">見出し</th></tr><tr><th id="b">見出し</th></tr></tbody></table>
    <table><caption>表題</caption><thead><tr><th id="c">見出し</th></tr></thead><tbody><tr><th id="d">見出し</th></tr></tbody></table></div>`, '');
  assert.deepEqual(await Promise.all(['#a', '#b', '#c', '#d'].map((s) => style(page, s, 'white-space'))), ['nowrap', 'normal', 'nowrap', 'normal']);
  await page.close();
});

test('prose: a wide table scrolls in its figure, the page does not; cells wrap, the top header row does not', async () => {
  const cell = 'とても長いセルの中身'.repeat(6);
  const body = `<div data-agate-typeset="prose" style="width:300px"><p id="p">本文</p>
    <figure id="f" tabindex="0"><table id="t"><thead><tr><th id="h">見出しの列</th><th>見出しの列</th><th>見出しの列</th><th>見出しの列</th><th>見出しの列</th></tr></thead>
    <tbody><tr><td id="c">${cell}</td><td>https://example.com/a/very/long/path/without/any/break/at/all</td><td>x</td><td>y</td><td>z</td></tr></tbody></table></figure></div>`;
  const page = await open(body, 'figure{margin:0}');
  assert.equal(await style(page, '#f', 'overflow-x'), 'auto');
  assert.equal(await style(page, '#h', 'white-space'), 'nowrap');
  assert.equal(await style(page, '#c', 'overflow-wrap'), 'anywhere');
  const r = await page.evaluate(() => {
    const f = document.querySelector('#f')!;
    const h = document.querySelector('#h')!.getBoundingClientRect();
    return { scrolls: f.scrollWidth > f.clientWidth, fw: f.getBoundingClientRect().width, page: document.documentElement.scrollWidth, headerLines: Math.round(h.height / 16) };
  });
  assert.ok(r.fw <= 300.5, JSON.stringify(r));
  assert.ok(r.page <= 600, JSON.stringify(r));
  assert.ok(r.headerLines <= 3, JSON.stringify(r)); // one line of text in the header, not one character per line
  await page.close();
});

test('prose: images keep inside the column in proportion; code wraps unless asked not to, with no tracking', async () => {
  const svg = encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="500"/>');
  const body = `<div data-agate-typeset="prose" style="width:300px"><p>本文<code id="ic">a_b</code></p>
    <img id="i" src="data:image/svg+xml,${svg}" width="1000" height="500" alt="">
    <pre id="pre">${'x'.repeat(200)}</pre><pre id="nw" data-agate-nowrap tabindex="0">${'y'.repeat(200)}</pre></div>`;
  const page = await open(body);
  await page.waitForFunction(() => (document.querySelector('#i') as HTMLImageElement).complete);
  const img = await page.evaluate(() => document.querySelector('#i')!.getBoundingClientRect().toJSON() as DOMRect);
  near(img.width, 300, 'image width');
  near(img.height, 150, 'image height');
  assert.equal(await style(page, '#pre', 'white-space'), 'pre-wrap');
  assert.equal(await page.evaluate(() => { const p = document.querySelector('#pre')!; return p.scrollWidth <= p.clientWidth + 1; }), true);
  assert.equal(await style(page, '#nw', 'white-space'), 'pre');
  assert.equal(await style(page, '#nw', 'overflow-x'), 'auto');
  near(px(await style(page, '#ic', 'letter-spacing')), 0, 'code tracking');
  await page.close();
});
