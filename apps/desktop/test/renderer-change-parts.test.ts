import { afterEach, describe, expect, it, vi } from 'vitest';
import { KIND, REASON, renderDiff } from '../src/renderer/panels/changeParts';
import { DICTS, setLocale } from '../src/renderer/i18n';

class FakeEl {
  tagName: string;
  className = '';
  textContent: string | null = null;
  attrs: Record<string, string> = {};
  children: FakeEl[] = [];

  constructor(tag: string) {
    this.tagName = tag.toUpperCase();
  }

  setAttribute(k: string, v: string): void {
    this.attrs[k] = v;
  }

  append(...nodes: FakeEl[]): void {
    this.children.push(...nodes);
  }
}

afterEach(() => {
  setLocale('uz');
  vi.unstubAllGlobals();
});

describe('panels/changeParts', () => {
  it('maps all change kinds and reasons to valid i18n keys', () => {
    for (const k of Object.values(KIND)) expect(DICTS.en[k]).toBeTruthy();
    for (const r of Object.values(REASON)) expect(DICTS.en[r]).toBeTruthy();
  });

  it('renders empty-diff message when diff has no lines', () => {
    setLocale('en');
    vi.stubGlobal('document', { createElement: (tag: string) => new FakeEl(tag) });

    const out = renderDiff('') as unknown as FakeEl;
    expect(out.tagName).toBe('P');
    expect(out.className).toBe('muted');
    expect(out.textContent).toBe(DICTS.en['changes.noDiff']);
  });

  it('renders unified diff lines with role="group" and +, −, space signs', () => {
    vi.stubGlobal('document', { createElement: (tag: string) => new FakeEl(tag) });

    const diff = ['@@ -1,3 +1,3 @@', ' keep', '-old', '+new'].join('\n');
    const out = renderDiff(diff) as unknown as FakeEl;

    expect(out.tagName).toBe('DIV');
    expect(out.className).toBe('diff');
    expect(out.attrs['role']).toBe('group');
    expect(out.children.length).toBeGreaterThanOrEqual(3);

    const signs = out.children.map((row) => row.children[0]!.textContent);
    expect(signs).toContain(' ');
    expect(signs).toContain('−');
    expect(signs).toContain('+');
  });
});
