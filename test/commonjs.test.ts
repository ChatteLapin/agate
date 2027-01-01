// A CommonJS project gets the same parts through require, with types, under both ways TypeScript has of finding them there.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
// TypeScript 7 no longer has node10, so projects that use it are on an older TypeScript.
import ts from 'typescript-5';

const root = fileURLToPath(new URL('..', import.meta.url));
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { exports: Record<string, unknown> };
const entries = Object.keys(pkg.exports).filter((e) => !e.endsWith('.css')).map((e) => e.slice(2));

/** A CommonJS project with this package installed. */
function project(): string {
  const dir = mkdtempSync(join(tmpdir(), 'agate-cjs-'));
  mkdirSync(join(dir, 'node_modules/@chattelapin'), { recursive: true });
  symlinkSync(root, join(dir, 'node_modules/@chattelapin/agate'), 'dir');
  writeFileSync(join(dir, 'package.json'), '{ "type": "commonjs" }');
  return dir;
}

test('require gives the CommonJS file of every part, with the same exports as import', async () => {
  const dir = project();
  try {
    const require = createRequire(join(dir, 'main.js'));
    for (const entry of entries) {
      const name = `@chattelapin/agate/${entry}`;
      assert.match(require.resolve(name).replaceAll('\\', '/'), new RegExp(`/dist/cjs/${entry}\\.js$`));
      const imported = await import(new URL(`../dist/${entry}.js`, import.meta.url).href) as object;
      assert.deepEqual(Object.keys(require(name) as object).sort(), Object.keys(imported).sort(), entry);
    }
    const { clip } = require('@chattelapin/agate/width') as typeof import('../src/width.js');
    assert.equal(clip('了解👍👍', 5), '了解👍…');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

/** A file that imports every part. Its last line is wrong on purpose: a part found without its types would let it through. */
function mainFile(dir: string): string {
  const file = join(dir, 'main.ts');
  writeFileSync(file, [
    ...entries.map((e, i) => `import * as m${i} from '@chattelapin/agate/${e}';`),
    `export const all = [${entries.map((_, i) => `m${i}`).join(', ')}];`,
    `import { clip } from '@chattelapin/agate/width';`,
    `export const wrong: number = clip('a', 1);`,
  ].join('\n'));
  return file;
}

test('TypeScript 7 finds the types from CommonJS (node16)', () => {
  const dir = project();
  try {
    mainFile(dir);
    const tsc = join(root, 'node_modules/typescript/bin/tsc');
    const options = ['--module', 'node16', '--strict', '--noEmit', '--target', 'es2022', '--types', '', '--pretty', 'false'];
    const { stdout } = spawnSync(process.execPath, [tsc, ...options, 'main.ts'], { cwd: dir, encoding: 'utf8' });
    assert.match(stdout, /^main\.ts\(\d+,\d+\): error TS2322: Type 'string' is not assignable to type 'number'\.\s*$/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

for (const [name, options] of [
  ['node10', { module: ts.ModuleKind.CommonJS, moduleResolution: ts.ModuleResolutionKind.Node10 }],
  ['node16', { module: ts.ModuleKind.Node16, moduleResolution: ts.ModuleResolutionKind.Node16 }],
] as const) {
  test(`TypeScript finds the types from CommonJS (${name})`, () => {
    const dir = project();
    try {
      const file = mainFile(dir);
      const program = ts.createProgram([file], { ...options, strict: true, noEmit: true, target: ts.ScriptTarget.ES2022, types: [] });
      const errors = ts.getPreEmitDiagnostics(program).map((d) => `TS${d.code} ${ts.flattenDiagnosticMessageText(d.messageText, ' ')}`);
      assert.deepEqual(errors, ["TS2322 Type 'string' is not assignable to type 'number'."]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
}
