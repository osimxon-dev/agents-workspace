// Rules for the renderer's folder layout (P3, docs/reports/ui-split.md): short files, the CSS parts in their fixed
// order, and the preload boundary (no Node in the page; values from @agentlounge/shared would pull zod into the bundle).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const renderer = join(__dirname, '../src/renderer');
const walk = (d: string): string[] =>
  readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
const files = walk(renderer);
const code = files.filter((f) => f.endsWith('.ts'));
const rel = (f: string): string => relative(renderer, f);
const read = (f: string): string => readFileSync(f, 'utf8');

// The old style.css, cut into contiguous parts. Later rules override earlier ones, so the order is part of the design.
const STYLE_ORDER = [
  'base',
  'layout',
  'agents',
  'terminal',
  'dialogs',
  'responsive',
  'panels',
  'chat',
  'voice',
  'welcome',
  'limit',
  'polish',
  'motion',
];

describe('renderer layout', () => {
  // The limit is for code and styles. The translations are one file per language by design (i18n/locales/*.json),
  // so they grow with every new string and are left out; their key parity is checked in renderer-i18n-locales.test.ts.
  it('no source file is longer than 200 lines', () => {
    const long = files
      .filter((f) => /\.(ts|css|json|html)$/.test(f) && !rel(f).startsWith('i18n/locales/'))
      .map((f) => [rel(f), read(f).split('\n').length - 1] as const)
      .filter(([, n]) => n > 200);
    expect(long).toEqual([]);
  });

  it('only index.html sits at the root; every folder holds files', () => {
    expect(
      readdirSync(renderer, { withFileTypes: true })
        .filter((e) => e.isFile())
        .map((e) => e.name),
    ).toEqual(['index.html']);
    const dirs = (d: string): string[] =>
      readdirSync(d, { withFileTypes: true })
        .filter((e) => e.isDirectory())
        .flatMap((e) => [join(d, e.name), ...dirs(join(d, e.name))]);
    for (const d of dirs(renderer)) expect(readdirSync(d).length, rel(d)).toBeGreaterThan(0);
  });

  it('index.html loads app/main.ts', () => {
    const src = /<script type="module" src="\.\/([^"]+)"><\/script>/.exec(read(join(renderer, 'index.html')))?.[1];
    expect(src).toBe('app/main.ts');
    expect(existsSync(join(renderer, src!))).toBe(true);
  });

  it('app/main.ts imports the tokens, then every styles/ part once, in the fixed order', () => {
    const imports = [...read(join(renderer, 'app/main.ts')).matchAll(/^import '([^']+\.css)';$/gm)].map((m) => m[1]);
    expect(imports).toEqual(['@agentlounge/tokens/tokens.css', ...STYLE_ORDER.map((n) => `../styles/${n}.css`)]);
    expect(readdirSync(join(renderer, 'styles')).sort()).toEqual(STYLE_ORDER.map((n) => `${n}.css`).sort());
    // No other module imports a styles/ part (that would move it in the bundle).
    for (const f of code) if (!f.endsWith('app/main.ts')) expect(read(f), rel(f)).not.toMatch(/styles\/\w+\.css/);
  });

  it('the page code has no Node or Electron access (everything goes through the preload bridge)', () => {
    for (const f of code) {
      const s = read(f);
      expect(s, rel(f)).not.toMatch(/from ['"](node:|electron['"]|fs['"]|path['"]|child_process['"])/);
      expect(s, rel(f)).not.toMatch(/\brequire\(/);
      expect(s, rel(f)).not.toMatch(/\bprocess\.(env|platform|versions)/);
    }
  });

  it('imports from @agentlounge/shared are type-only (a value import would bundle zod)', () => {
    let seen = 0;
    for (const f of code) {
      for (const m of read(f).matchAll(/^import (.*) from '@agentlounge\/shared';$/gm)) {
        seen++;
        expect(m[1], rel(f)).toMatch(/^type /);
      }
    }
    expect(seen).toBeGreaterThan(10);
  });
});
