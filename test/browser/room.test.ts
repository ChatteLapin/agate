// The room texts really take. BROWSER=webkit runs the same tests on Safari's engine.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { chromium, webkit, type Browser, type Page } from 'playwright';
import { roomCss, roomHtml, type RoomTexts } from '../../src/room.js';

let browser: Browser;
// A WebKit that needs a wrapper to start (system libraries missing, say): AGATE_WEBKIT=/path/to/it
const WEBKIT_PATH = process.env['BROWSER'] === 'webkit' ? process.env['AGATE_WEBKIT'] : undefined;
before(async () => { browser = await (process.env['BROWSER'] === 'webkit' ? webkit : chromium).launch(WEBKIT_PATH ? { executablePath: WEBKIT_PATH } : {}); });
after(() => browser?.close());

const LABEL = { en: ['Save', 'Saving the changes…'], ja: ['保存', '保存中…'] };
const HEADING = { en: 'Everything you need to look after a small garden', ja: '小さな庭の手入れ' };

async function open(body: string, css = ''): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 320, height: 600 } });
  await page.setContent(`<!doctype html><html lang="en"><meta charset="utf-8"><style>${roomCss} body{margin:0;font:16px/1.5 sans-serif} ${css}</style>${body}</html>`);
  return page;
}
interface Box { x: number; y: number; width: number; height: number }
const boxes = (page: Page, selector: string) => page.locator(selector).evaluateAll((all) => all.map((el) => {
  const { x, y, width, height } = el.getBoundingClientRect();
  return { x, y, width, height };
})) as Promise<Box[]>;
const near = (a: number, b: number, what: string) => assert.ok(Math.abs(a - b) < 0.6, `${what}: ${a} and ${b}`);

test('a button is as large as its longest text, whichever is shown', async () => {
  const button = (inner: string) => `<div><button>${inner}</button></div>`;
  const texts = Object.values(LABEL).flat();
  const page = await open(texts.map((text) => button(roomHtml(text, LABEL))).join('') + texts.map(button).join(''), 'button{font:inherit}');
  const all = await boxes(page, 'button');
  const [roomy, bare] = [all.slice(0, texts.length), all.slice(texts.length)];
  const widest = Math.max(...bare.map((box) => box.width));
  for (const box of roomy) near(box.width, widest, 'width');
  for (const box of roomy) near(box.height, roomy[0]!.height, 'height');
  // The text sits in the middle, as it would in a button of its own.
  const middle = await page.locator('button').first().evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el.querySelector('.agate-room > :first-child')!);
    const [text, box] = [range.getBoundingClientRect(), el.getBoundingClientRect()];
    return [text.x + text.width / 2, box.x + box.width / 2];
  });
  near(middle[0]!, middle[1]!, 'middle');
  await page.close();
});

test('a heading that wraps keeps the lines of the tallest, and what follows does not move', async () => {
  const at = async (shown: string, width: number) => {
    const page = await open(`<div style="width:${width}px"><h1>${roomHtml(shown, HEADING)}</h1><p>next</p></div>`, 'h1{margin:0;font-size:28px}');
    const [[room], [next], [heading]] = await Promise.all([boxes(page, '.agate-room'), boxes(page, 'p'), boxes(page, 'h1')]);
    await page.close();
    return { y: next!.y, width: room!.width, height: heading!.height };
  };
  for (const width of [300, 200]) {
    const [en, ja] = [await at(HEADING.en, width), await at(HEADING.ja, width)];
    near(en.y, ja.y, 'what follows');
    assert.ok(ja.height > 28 * 1.5 * 1.9, `at least two lines: ${ja.height}`);
    assert.ok(ja.width <= width + 0.6, `inside the column: ${ja.width}`);
  }
});

test('the line it sits in does not move either, with a font of another size for one language', async () => {
  const line = (shown: string, lang: string) => `<p>before <b>${roomHtml(shown, LABEL, { lang })}</b> <i>after</i></p>`;
  const page = await open(line('Save', 'en') + line('保存', 'ja'), 'p{margin:0;height:80px} :lang(ja){font-size:22px;font-family:serif}');
  const [first, second] = await boxes(page, 'i');
  near(first!.x, second!.x, 'x');
  near(first!.y, second!.y - 80, 'y');
  await page.close();
});

test('only the shown text is on the page: for reading, finding and copying', async () => {
  const page = await open(`<button>${roomHtml('Save', LABEL)}</button>`);
  assert.equal(await page.locator('button').textContent(), 'Save');
  assert.equal(await page.locator('button').innerText(), 'Save');
  assert.equal(await page.getByRole('button', { name: 'Save', exact: true }).count(), 1);
  assert.equal(await page.evaluate(() => { getSelection()!.selectAllChildren(document.body); return getSelection()!.toString().trim(); }), 'Save');
  // Changing the first element is all it takes.
  const [before] = await boxes(page, 'button');
  await page.evaluate(() => { document.querySelector('.agate-room > :first-child')!.textContent = '保存中…'; });
  near((await boxes(page, 'button'))[0]!.width, before!.width, 'width after a change');
  await page.close();
});

test('hidden still hides', async () => {
  const page = await open(`<p>${roomHtml('Save', LABEL)}</p>`);
  await page.locator('.agate-room').evaluate((el: HTMLElement) => { el.hidden = true; });
  assert.equal(await page.locator('.agate-room').isVisible(), false);
  await page.close();
});

test('vertical text keeps its length', async () => {
  const texts: RoomTexts = ['保存', '保存しています'];
  const page = await open([...texts.map((text) => roomHtml(text, texts)), '保存しています'].map((inner) => `<a>${inner}</a>`).join(''), 'a{display:inline-block;writing-mode:vertical-rl}');
  const [short, long, bare] = await boxes(page, 'a');
  near(short!.height, long!.height, 'length');
  // Against the text itself, not a number: the font that stands in for Japanese differs between machines.
  near(long!.height, bare!.height, 'as long as the longest');
  await page.close();
});

test('unseen texts are unseen, also with everyday rules of the page around them', async () => {
  const texts = Object.values(LABEL).flat();
  for (const css of ['', 'button span{display:inline-block}', 'button span{display:block}', 'span:empty{display:none}', '[aria-hidden=true]{display:none}', 'button:not(.x) span{visibility:visible}']) {
    const page = await open(texts.map((text) => `<div><button>${roomHtml(text, LABEL)}</button></div>`).join(''), css);
    const all = await boxes(page, 'button');
    for (const box of all) near(box.width, all[1]!.width, `width with ${css}`);
    assert.ok(all[0]!.height < 40, `one line with ${css}: ${all[0]!.height}`);
    assert.deepEqual(await page.locator('[data-agate-room]').evaluateAll((els) => [...new Set(els.map((el) => getComputedStyle(el).visibility))]), ['hidden'], css);
    await page.close();
  }
});

test('in a place too narrow for the longest, the short one stays in sight', async () => {
  for (const align of ['center', 'right']) {
    const page = await open(`<div id="place">${roomHtml('OK', ['OK', 'Saving the changes now'])}</div>`, `#place{width:80px;white-space:nowrap;overflow:hidden;text-align:${align}}`);
    const [left, right] = await page.evaluate(() => {
      const range = document.createRange();
      range.selectNodeContents(document.querySelector('.agate-room > :first-child')!);
      const { left, right } = range.getBoundingClientRect();
      return [left, right];
    });
    assert.ok(left! >= 0 && right! <= 80.6, `${align}: ${left} to ${right}`);
    await page.close();
  }
});

test('it stays in its line, underlined like the link around it, and an indent counts once', async () => {
  const page = await open(`<p>go to <a href="#">${roomHtml('Home', ['Home', 'Start'])}</a> <i>now</i></p>`, 'p{text-indent:32px}');
  const [[p], [room], [after]] = await Promise.all([boxes(page, 'p'), boxes(page, '.agate-room'), boxes(page, 'i')]);
  assert.ok(p!.height < 30, `one line: ${p!.height}`);
  assert.ok(after!.x - room!.x < 70, `no second indent: ${after!.x - room!.x}`);
  assert.equal(await page.locator('.agate-room > :first-child').evaluate((el) => getComputedStyle(el).textDecorationLine), 'underline');
  await page.close();
});
