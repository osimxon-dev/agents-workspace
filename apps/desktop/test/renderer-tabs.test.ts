import { afterEach, describe, expect, it, vi } from 'vitest';
import { setupTabs, type Tab } from '../src/renderer/app/tabs';

interface FakeTabBtn {
  dataset: Record<string, string>;
  disabled: boolean;
  attrs: Record<string, string>;
  setAttribute(k: string, v: string): void;
  addEventListener(ev: string, fn: () => void): void;
  click(): void;
}

function makeTabBtn(tab: Tab): FakeTabBtn {
  const attrs: Record<string, string> = {};
  const handlers: Array<() => void> = [];
  return {
    dataset: { tabBtn: tab },
    disabled: false,
    attrs,
    setAttribute(k: string, v: string) {
      attrs[k] = v;
    },
    addEventListener(ev: string, fn: () => void) {
      if (ev === 'click') handlers.push(fn);
    },
    click() {
      for (const fn of handlers) fn();
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('app/tabs', () => {
  it('switches tabs on click, blocks terminal without selected worker, and syncs aria-selected', () => {
    const buttons = [makeTabBtn('chat'), makeTabBtn('office'), makeTabBtn('terminal')];
    const mediaListeners: Array<() => void> = [];
    const wide = {
      matches: false,
      addEventListener: (_ev: string, fn: () => void) => mediaListeners.push(fn),
    };

    vi.stubGlobal('document', {
      querySelectorAll: (sel: string) => (sel === '[data-tab-btn]' ? buttons : []),
    });
    vi.stubGlobal('matchMedia', () => wide);

    let selected: string | null = null;
    const app = { dataset: { tab: 'chat' } } as unknown as HTMLElement;
    const tabs = setupTabs(app, () => selected);

    tabs.syncTabs();
    expect(buttons[0]!.attrs['aria-selected']).toBe('true');
    expect(buttons[2]!.disabled).toBe(true);

    // Clicking terminal while no worker is selected does nothing.
    buttons[2]!.click();
    expect(app.dataset['tab']).toBe('chat');

    // Selecting a worker enables terminal and allows switching to it.
    selected = 'worker-1';
    tabs.syncTabs();
    expect(buttons[2]!.disabled).toBe(false);
    buttons[2]!.click();
    expect(app.dataset['tab']).toBe('terminal');
    expect(buttons[2]!.attrs['aria-selected']).toBe('true');

    // Losing the selected worker falls back from terminal to office.
    selected = null;
    tabs.syncTabs();
    expect(app.dataset['tab']).toBe('office');
    expect(buttons[1]!.attrs['aria-selected']).toBe('true');
    expect(buttons[2]!.disabled).toBe(true);
  });

  it('switches from chat to office when viewport becomes wide (>900px)', () => {
    const buttons = [makeTabBtn('chat'), makeTabBtn('office'), makeTabBtn('terminal')];
    const mediaListeners: Array<() => void> = [];
    const wide = {
      matches: false,
      addEventListener: (_ev: string, fn: () => void) => mediaListeners.push(fn),
    };

    vi.stubGlobal('document', {
      querySelectorAll: () => buttons,
    });
    vi.stubGlobal('matchMedia', () => wide);

    const app = { dataset: { tab: 'chat' } } as unknown as HTMLElement;
    setupTabs(app, () => null);

    wide.matches = true;
    for (const fn of mediaListeners) fn();
    expect(app.dataset['tab']).toBe('office');
  });
});
