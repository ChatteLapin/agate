// Shoots the specimen in Chromium and WebKit, with the font in two versions, and compares the shots with the last ones.
//
//   npm run specimen                    shoot, compare with specimen/ref, write specimen/out/index.html
//   npm run specimen -- --update        the same, then keep these shots as the ones to compare with next time
//   npm run specimen -- --css a.css     add CSS to every page (repeatable)
//   npm run specimen -- --mark data-x   write the marks as data-x="…" instead of data-agate-typeset="…"
//   npm run specimen -- --plain         leave out agate's own typesetting (to shoot another style sheet alone)
//   npm run specimen -- --chars         write specimen/fonts/chars.txt from the cases, for make-fonts.py
//
// See specimen/README.md.
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium, webkit, type Browser, type BrowserType } from 'playwright';
import { verticalCss } from '../src/vertical.js';
import { cases, specimenChars, type Case } from './cases.js';

const HERE = import.meta.dirname;
const FONTS = join(HERE, 'fonts');
const OUT = join(HERE, 'out');
const REF = join(HERE, 'ref');

const { values } = parseArgs({
  options: {
    update: { type: 'boolean', default: false },
    chars: { type: 'boolean', default: false },
    plain: { type: 'boolean', default: false },
    css: { type: 'string', multiple: true, default: [] },
    mark: { type: 'string', default: 'data-agate-typeset' },
    // Values of the mark to write differently, as from=to: --rename vertical=tate
    rename: { type: 'string', multiple: true, default: [] },
  },
});

if (values.chars) {
  writeFileSync(join(FONTS, 'chars.txt'), specimenChars());
  console.log(`fonts/chars.txt: ${[...specimenChars()].length} characters. Now run make-fonts.py.`);
  process.exit(0);
}

// built-chars.txt is written by make-fonts.py after the fonts, so it tells what the fonts hold.
const have = new Set(readFileSync(join(FONTS, 'built-chars.txt'), 'utf8'));
const missing = [...specimenChars()].filter((ch) => !have.has(ch));
if (missing.length > 0) {
  console.error(`The font lacks ${missing.join('')}. Run: npm run specimen -- --chars, then make-fonts.py.`);
  process.exit(1);
}

const engines: readonly (readonly [string, BrowserType])[] = [['chromium', chromium], ['webkit', webkit]];
const fonts = [['full', 'specimen.woff2'], ['flat', 'specimen-flat.woff2']] as const;
const typesetCss = values.plain ? '' : readFileSync(join(HERE, '../src/typeset.css'), 'utf8');
const extraCss = values.css.map((file) => readFileSync(resolve(file), 'utf8')).join('\n');
const renames = new Map(values.rename.map((pair) => pair.split('=') as [string, string]));

function markup(c: Case): string {
  return c.html.replace(/data-agate-typeset="([^"]*)"/g, (_, value: string) => `${values.mark}="${renames.get(value) ?? value}"`);
}

function page(c: Case): string {
  return `<!doctype html><html lang="${c.lang}"><meta charset="utf-8"><style>
@font-face { font-family: Specimen; src: url(/font.woff2) format('woff2'); }
html { font-family: Specimen; font-synthesis: none; font-size: 16px; color: #222; background: #fff; -webkit-text-size-adjust: none; }
body { margin: 24px; }
${verticalCss}
</style><style>${typesetCss}</style><style>${extraCss}</style><body>${markup(c)}</body></html>`;
}

interface Shot { case: Case; engine: string; font: string; file: string; state: 'same' | 'changed' | 'new'; pixels: number }

async function shootAll(): Promise<Shot[]> {
  rmSync(OUT, { recursive: true, force: true });
  const shots: Shot[] = [];
  for (const [engine, type] of engines) {
    // A WebKit that needs a wrapper to start (missing system libraries, say): AGATE_WEBKIT=/path/to/it
    const path = engine === 'webkit' ? process.env['AGATE_WEBKIT'] : undefined;
    const browser = await type.launch(path ? { executablePath: path } : {});
    for (const [font, file] of fonts) {
      mkdirSync(join(OUT, `${engine}-${font}`), { recursive: true });
      for (const c of cases) {
        const tab = await browser.newPage({ viewport: { width: c.width, height: 200 }, deviceScaleFactor: 1 });
        await tab.route('http://specimen.test/**', (route) => {
          const path = new URL(route.request().url()).pathname;
          if (path === '/font.woff2') return route.fulfill({ contentType: 'font/woff2', body: readFileSync(join(FONTS, file)) });
          return route.fulfill({ contentType: 'text/html; charset=utf-8', body: page(c) });
        });
        await tab.goto('http://specimen.test/');
        const loaded = await tab.evaluate(async () => { await document.fonts.ready; return document.fonts.check('16px Specimen'); });
        if (!loaded) throw new Error(`${engine}: the font did not load for ${c.id}`);
        const name = `${engine}-${font}/${c.id}.png`;
        await tab.screenshot({ path: join(OUT, name), fullPage: true, animations: 'disabled', caret: 'hide' });
        await tab.close();
        shots.push({ case: c, engine, font, file: name, state: 'new', pixels: 0 });
      }
    }
    await browser.close();
  }
  return shots;
}

// Compares in the browser, so no image library is needed. Written as a string: the loader that runs
// this file adds helpers to functions, and they do not exist in the page.
const COMPARE = `async (a, b) => {
  const load = async (base64) => createImageBitmap(await (await fetch('data:image/png;base64,' + base64)).blob());
  const [old, now] = await Promise.all([load(a), load(b)]);
  const width = Math.max(old.width, now.width);
  const height = Math.max(old.height, now.height);
  const pixels = (image) => {
    const context = new OffscreenCanvas(width, height).getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, width, height);
    context.drawImage(image, 0, 0);
    return context.getImageData(0, 0, width, height).data;
  };
  const before = pixels(old);
  const after = pixels(now);
  const diff = new ImageData(width, height);
  let count = 0;
  for (let i = 0; i < before.length; i += 4) {
    const differs = before[i] !== after[i] || before[i + 1] !== after[i + 1] || before[i + 2] !== after[i + 2];
    if (differs) count++;
    // Changed pixels in red, the rest faint.
    const grey = 255 - (255 - after[i]) * 0.2;
    diff.data.set(differs ? [220, 30, 30, 255] : [grey, grey, grey, 255], i);
  }
  const resized = old.width !== now.width || old.height !== now.height;
  if (count === 0 && !resized) return { count: 0, png: '' };
  const canvas = new OffscreenCanvas(width, height);
  canvas.getContext('2d').putImageData(diff, 0, 0);
  const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer());
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return { count: Math.max(count, 1), png: btoa(binary) };
}`;

async function compare(browser: Browser, shots: Shot[]): Promise<void> {
  const tab = await browser.newPage();
  for (const shot of shots) {
    const ref = join(REF, shot.file);
    if (!existsSync(ref)) continue;
    const before = readFileSync(ref).toString('base64');
    const after = readFileSync(join(OUT, shot.file)).toString('base64');
    const result = await tab.evaluate<{ count: number; png: string }>(`(${COMPARE})(${JSON.stringify(before)}, ${JSON.stringify(after)})`);
    shot.pixels = result.count;
    shot.state = result.count === 0 ? 'same' : 'changed';
    if (shot.state === 'changed') {
      copyFileSync(ref, join(OUT, shot.file.replace(/\.png$/, '.ref.png')));
      writeFileSync(join(OUT, shot.file.replace(/\.png$/, '.diff.png')), Buffer.from(result.png, 'base64'));
    }
  }
  await tab.close();
}

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function report(shots: Shot[]): string {
  const cell = (shot: Shot) => {
    const label = `${shot.engine}, ${shot.font === 'full' ? 'font with tight-setting data' : 'same font without it'}`;
    const state = shot.state === 'changed' ? `<b class="changed">changed: ${shot.pixels} px</b>` : shot.state === 'new' ? '<b>new</b>' : 'same';
    const extra = shot.state === 'changed'
      ? `<details><summary>before / where</summary><img src="${shot.file.replace(/\.png$/, '.ref.png')}" alt="before"><img src="${shot.file.replace(/\.png$/, '.diff.png')}" alt="where it changed"></details>`
      : '';
    return `<figure><figcaption>${label} · ${state}</figcaption><img src="${shot.file}" alt="">${extra}</figure>`;
  };
  const sections = cases.map((c) => {
    const mine = shots.filter((s) => s.case === c);
    return `<section><h2>${c.id}</h2><p>${escape(c.look)}</p><div class="grid">${mine.map(cell).join('')}</div></section>`;
  });
  const changed = shots.filter((s) => s.state === 'changed').length;
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>agate specimen</title><style>
body { font: 14px/1.5 system-ui, sans-serif; margin: 24px; color: #222; }
.grid { display: grid; grid-template-columns: repeat(2, max-content); gap: 16px; overflow-x: auto; }
figure { margin: 0; } img { display: block; border: 1px solid #ccc; max-width: 100%; }
.changed { color: #c00; } details img { margin-top: 4px; }
</style><h1>agate specimen</h1>
<p>${shots.length} shots, ${changed} changed${values.plain ? ', without agate typeset' : ', with agate typeset'}${values.css.length ? `, extra CSS: ${values.css.map(escape).join(', ')}` : ''}.</p>
${sections.join('\n')}</html>`;
}

const shots = await shootAll();
const browser = await chromium.launch();
await compare(browser, shots);
await browser.close();
writeFileSync(join(OUT, 'index.html'), report(shots));

if (values.update) {
  rmSync(REF, { recursive: true, force: true });
  for (const shot of shots) {
    mkdirSync(join(REF, `${shot.engine}-${shot.font}`), { recursive: true });
    copyFileSync(join(OUT, shot.file), join(REF, shot.file));
  }
}

const count = (state: Shot['state']) => shots.filter((s) => s.state === state).length;
console.log(`${shots.length} shots: ${count('same')} same, ${count('changed')} changed, ${count('new')} new. Report: specimen/out/index.html${values.update ? ' (kept as the new reference)' : ''}`);
