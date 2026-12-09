import { afterEach, describe, expect, it, vi } from 'vitest';
import { applyLabels } from '../src/renderer/app/labels';
import { DICTS, setLocale } from '../src/renderer/i18n';

interface FakeEl {
  textContent: string | null;
  attrs: Record<string, string>;
  dataset: Record<string, string>;
  setAttribute(k: string, v: string): void;
}

function makeFakeEl(dataset: Record<string, string> = {}): FakeEl {
  const attrs: Record<string, string> = {};
  return {
    textContent: null,
    attrs,
    dataset,
    setAttribute(k: string, v: string) {
      attrs[k] = v;
    },
  };
}

afterEach(() => {
  setLocale('uz');
  vi.unstubAllGlobals();
});

describe('app/labels', () => {
  it('applies all localized labels, sets lang and aria attributes, relabels parts, and paints', () => {
    setLocale('en');
    const ids = [
      '#room-name',
      '#btn-add',
      '#btn-stop',
      '#menu-changes',
      '#menu-timeline',
      '#menu-history',
      '#menu-welcome',
      '#menu-doctor',
      '#menu-about',
      '#btn-menu',
      '#menu-lang-label',
      '#menu-notifications-label',
      '#menu-sounds-label',
      '#tab-chat',
      '#tab-office',
      '#tab-terminal',
      '#view-office',
      '#view-terminal',
      '#stale-note',
      '#office',
    ];
    const elements = new Map(ids.map((id) => [id, makeFakeEl()]));
    const langButtons = [makeFakeEl({ lang: 'uz' }), makeFakeEl({ lang: 'en' }), makeFakeEl({ lang: 'ru' })];
    const docEl = { lang: '' };

    vi.stubGlobal('document', {
      documentElement: docEl,
      querySelector: (sel: string) => elements.get(sel) ?? null,
      querySelectorAll: (sel: string) => (sel === '[data-lang]' ? langButtons : []),
    });

    const parts = {
      chat: { relabel: vi.fn() },
      addDialog: { relabel: vi.fn() },
      panels: { relabel: vi.fn() },
      welcome: { relabel: vi.fn() },
      term: { relabel: vi.fn() },
    };
    const paint = vi.fn();

    applyLabels(true, parts, paint);

    expect(docEl.lang).toBe('en');
    expect(elements.get('#room-name')!.textContent).toBe(`${DICTS.en['app.title']} · ${DICTS.en['app.demo']}`);
    expect(elements.get('#btn-add')!.textContent).toBe(DICTS.en['bar.add']);
    expect(elements.get('#btn-menu')!.attrs['aria-label']).toBe(DICTS.en['bar.menu']);
    expect(elements.get('#office')!.attrs['aria-label']).toBe(DICTS.en['office.label']);

    expect(langButtons[0]!.attrs['aria-pressed']).toBe('false');
    expect(langButtons[1]!.attrs['aria-pressed']).toBe('true');
    expect(langButtons[2]!.attrs['aria-pressed']).toBe('false');

    for (const part of Object.values(parts)) expect(part.relabel).toHaveBeenCalledTimes(1);
    expect(paint).toHaveBeenCalledTimes(1);

    applyLabels(false, parts, paint);
    expect(elements.get('#room-name')!.textContent).toBe(DICTS.en['app.title']);
  });
});
