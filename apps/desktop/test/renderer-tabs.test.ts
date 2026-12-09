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
    const buttons = [makeTabBtn('office'), makeTabBtn('terminal'), makeTabBtn('chat')];
    vi.stubGlobal('document', {
      querySelectorAll: (sel: string) => (sel === '[data-tab-btn]' ? buttons : []),
    });

    let selected: string | null = null;
    const app = { dataset: { tab: 'office' } } as unknown as HTMLElement;
    const tabs = setupTabs(app, () => selected);

    const [office, terminal, chat] = buttons as [FakeTabBtn, FakeTabBtn, FakeTabBtn];

    tabs.syncTabs();
    expect(office.attrs['aria-selected']).toBe('true');
    expect(terminal.disabled).toBe(true);

    // Clicking terminal while no worker is selected does nothing.
    terminal.click();
    expect(app.dataset['tab']).toBe('office');

    // Chat is a tab like the others: it works without a worker, and the other panes are not selected.
    chat.click();
    expect(app.dataset['tab']).toBe('chat');
    expect(chat.attrs['aria-selected']).toBe('true');
    expect(office.attrs['aria-selected']).toBe('false');

    // Selecting a worker enables terminal and allows switching to it.
    selected = 'worker-1';
    tabs.syncTabs();
    expect(terminal.disabled).toBe(false);
    terminal.click();
    expect(app.dataset['tab']).toBe('terminal');
    expect(terminal.attrs['aria-selected']).toBe('true');

    // Losing the selected worker falls back from terminal to office.
    selected = null;
    tabs.syncTabs();
    expect(app.dataset['tab']).toBe('office');
    expect(office.attrs['aria-selected']).toBe('true');
    expect(terminal.disabled).toBe(true);

    // Chat stays chat when the worker goes away.
    chat.click();
    tabs.syncTabs();
    expect(app.dataset['tab']).toBe('chat');
  });
});
