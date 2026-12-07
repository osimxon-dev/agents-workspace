// Page CSP (docs/reports/terminal-csp.md). Owner decision 2026-12-05: `style-src` allows 'unsafe-inline' so xterm's
// DOM renderer can colour the terminal in the built app. Everything else stays strict; this test keeps it that way.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

function csp(): Map<string, string[]> {
  const html = readFileSync(join(__dirname, '../src/renderer/index.html'), 'utf8');
  const m = /<meta http-equiv="Content-Security-Policy" content="([^"]+)">/.exec(html);
  if (!m) throw new Error('no CSP meta tag in index.html');
  return new Map(
    m[1]!
      .split(';')
      .map((d) => d.trim())
      .filter(Boolean)
      .map((d) => {
        const [name, ...values] = d.split(/\s+/);
        return [name!, values] as [string, string[]];
      }),
  );
}

describe('page CSP', () => {
  it('allows inline styles (xterm colours) and nothing more for styles', () => {
    expect(csp().get('style-src')).toEqual(["'self'", "'unsafe-inline'"]);
  });

  it('keeps scripts, network and embedding strict', () => {
    const p = csp();
    expect(p.get('default-src')).toEqual(["'self'"]);
    expect(p.get('script-src')).toEqual(["'self'"]);
    expect(p.get('connect-src')).toEqual(["'none'"]);
    expect(p.get('img-src')).toEqual(["'self'", 'data:']);
    for (const d of ['object-src', 'base-uri', 'form-action', 'frame-src']) expect(p.get(d)).toEqual(["'none'"]);
  });
});
