import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderAbout } from '../src/renderer/panels/about';
import { DICTS, setLocale } from '../src/renderer/i18n';

class FakeEl {
  tagName: string;
  className = '';
  textContent: string | null = null;
  children: FakeEl[] = [];

  constructor(tag: string) {
    this.tagName = tag.toUpperCase();
  }

  append(...nodes: FakeEl[]): void {
    this.children.push(...nodes);
  }

  replaceChildren(...nodes: FakeEl[]): void {
    this.children = [...nodes];
  }
}

afterEach(() => {
  setLocale('uz');
  vi.unstubAllGlobals();
});

describe('panels/about', () => {
  it('renders localized title, privacy heading, and 4 privacy points', () => {
    setLocale('en');
    vi.stubGlobal('document', { createElement: (tag: string) => new FakeEl(tag) });

    const title = new FakeEl('h2');
    const body = new FakeEl('div');
    body.append(new FakeEl('p')); // stale content should be replaced

    renderAbout({
      title: title as unknown as HTMLElement,
      body: body as unknown as HTMLElement,
    });

    expect(title.textContent).toBe(DICTS.en['about.title']);
    expect(body.children).toHaveLength(1);
    const wrap = body.children[0]!;
    expect(wrap.className).toBe('panel-section about');
    expect(wrap.children[0]!.textContent).toBe(DICTS.en['about.privacy']);
    const list = wrap.children[1]!;
    expect(list.children.map((li) => li.textContent)).toEqual([
      DICTS.en['about.local'],
      DICTS.en['about.claude'],
      DICTS.en['about.creds'],
      DICTS.en['about.data'],
    ]);
  });
});
