import type { AgentEvent } from '@agentlounge/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPanels } from '../src/renderer/panels/panels';
import { DICTS, setLocale } from '../src/renderer/i18n';
import type { Bridge } from '../src/renderer/ipc/bridge';
import { AgentStore } from '../src/renderer/state/store';

class FakeEl {
  tagName: string;
  className = '';
  textContent: string | null = null;
  type = '';
  open = false;
  scrollTop = 0;
  dataset: Record<string, string> = {};
  attrs: Record<string, string> = {};
  children: FakeEl[] = [];
  listeners = new Map<string, Array<(e?: unknown) => void>>();

  constructor(tag: string) {
    this.tagName = tag.toUpperCase();
  }

  setAttribute(k: string, v: string): void {
    this.attrs[k] = v;
  }

  append(...nodes: FakeEl[]): void {
    this.children.push(...nodes);
  }

  replaceChildren(...nodes: FakeEl[]): void {
    this.children = [...nodes];
  }

  addEventListener(ev: string, fn: (e?: unknown) => void): void {
    const list = this.listeners.get(ev) ?? [];
    list.push(fn);
    this.listeners.set(ev, list);
  }

  trigger(ev: string, eventObj?: unknown): void {
    for (const fn of this.listeners.get(ev) ?? []) fn(eventObj);
  }

  showModal(): void {
    this.open = true;
  }

  close(): void {
    this.open = false;
    this.trigger('close');
  }
}

afterEach(() => {
  setLocale('uz');
  vi.unstubAllGlobals();
});

describe('panels/panels shell', () => {
  it('opens views, tracks current(), handles close/backdrop/relabel/refresh/handleEvent', async () => {
    setLocale('en');
    vi.stubGlobal('document', { createElement: (tag: string) => new FakeEl(tag) });

    const title = new FakeEl('h2');
    const body = new FakeEl('div');
    const closeBtn = new FakeEl('button');
    const dlg = new FakeEl('dialog');
    (dlg as unknown as { querySelector: (sel: string) => FakeEl | null }).querySelector = (sel: string) => {
      if (sel === '[data-panel-title]') return title;
      if (sel === '[data-panel-body]') return body;
      if (sel === '[data-panel-close]') return closeBtn;
      return null;
    };

    const invoke = vi.fn().mockResolvedValue({ ok: true, data: [] });
    const bridge = { demo: false, invoke, onEvent: () => () => {} } as unknown as Bridge;
    const store = new AgentStore();
    const panels = createPanels(dlg as unknown as HTMLDialogElement, bridge, store, (id) => id);

    expect(panels.current()).toBeNull();
    // relabel() while closed is a no-op.
    panels.relabel();
    expect(title.textContent).toBeNull();

    panels.open('about');
    expect(panels.current()).toBe('about');
    expect(dlg.open).toBe(true);
    expect(dlg.dataset['kind']).toBe('about');
    expect(closeBtn.attrs['aria-label']).toBe(DICTS.en['panel.close']);
    expect(title.textContent).toBe(DICTS.en['about.title']);

    // Locale switch + relabel updates title.
    setLocale('ru');
    panels.relabel();
    expect(title.textContent).toBe(DICTS.ru['about.title']);

    // Backdrop click closes dialog.
    dlg.trigger('click', { target: dlg });
    expect(panels.current()).toBeNull();
    expect(dlg.open).toBe(false);

    // openGuest opens guest view and refresh() re-renders it.
    panels.openGuest('g-missing');
    expect(panels.current()).toBe('guest');
    panels.refresh();
    expect(dlg.open).toBe(true);

    // Close button closes dialog.
    closeBtn.trigger('click');
    expect(panels.current()).toBeNull();

    // handleEvent forwards to timeline without throwing.
    panels.open('timeline');
    await Promise.resolve();
    panels.handleEvent({
      v: 1,
      seq: 1,
      ts: '2026-01-01T00:00:00.000Z',
      type: 'chat.message',
      payload: { id: 'm1', from: 'user', to: 'all', text: 'hello', at: '2026-01-01T00:00:00.000Z' },
    } as AgentEvent);
    expect(title.textContent).toBe(DICTS.ru['timeline.title']);
  });
});
