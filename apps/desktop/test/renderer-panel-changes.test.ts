import { afterEach, describe, expect, it, vi } from 'vitest';
import { createChangesView } from '../src/renderer/panels/changes';
import type { PanelContext } from '../src/renderer/panels/context';
import { DICTS, setLocale } from '../src/renderer/i18n';
import type { Bridge } from '../src/renderer/ipc/bridge';
import { AgentStore } from '../src/renderer/state/store';

class FakeEl {
  tagName: string;
  className = '';
  textContent: string | null = null;
  type = '';
  title = '';
  disabled = false;
  hidden = false;
  checked = false;
  attrs: Record<string, string> = {};
  children: FakeEl[] = [];
  listeners = new Map<string, Array<() => void>>();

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

  addEventListener(ev: string, fn: () => void): void {
    const list = this.listeners.get(ev) ?? [];
    list.push(fn);
    this.listeners.set(ev, list);
  }

  click(): void {
    for (const fn of this.listeners.get('click') ?? []) fn();
  }
}

function findAll(root: FakeEl, pred: (n: FakeEl) => boolean): FakeEl[] {
  const out: FakeEl[] = [];
  const walk = (n: FakeEl): void => {
    if (pred(n)) out.push(n);
    for (const c of n.children) walk(c);
  };
  walk(root);
  return out;
}

afterEach(() => {
  setLocale('uz');
  vi.unstubAllGlobals();
});

describe('panels/changes', () => {
  it('loads changes on open, shows non-git warning and empty state, and refreshes only on version bump', async () => {
    setLocale('en');
    vi.stubGlobal('document', { createElement: (tag: string) => new FakeEl(tag) });

    const title = new FakeEl('h2');
    const body = new FakeEl('div');
    const store = new AgentStore();
    const invoke = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        data: { git: false, warning: 'Not a git repo', changes: [] },
      })
      .mockResolvedValueOnce({
        ok: true,
        data: { git: true, changes: [] },
      });

    const ctx: PanelContext = {
      title: title as unknown as HTMLElement,
      body: body as unknown as HTMLElement,
      bridge: { demo: false, invoke, onEvent: () => () => {} } as unknown as Bridge,
      store,
      nameOf: (id) => id,
      kind: () => 'changes',
      render: () => view.render(),
    };

    const view = createChangesView(ctx);
    view.open();
    await Promise.resolve();
    await Promise.resolve();

    expect(title.textContent).toBe(DICTS.en['changes.title']);
    expect(findAll(body, (n) => n.textContent === 'Not a git repo')).toHaveLength(1);
    expect(findAll(body, (n) => n.textContent === DICTS.en['changes.empty'])).toHaveLength(1);

    // Same changeVersion -> refresh() does not reload.
    view.refresh();
    expect(invoke).toHaveBeenCalledTimes(1);

    // file.changed bumps changeVersion -> refresh() reloads.
    store.apply({
      v: 1,
      seq: 1,
      ts: '2026-01-01T00:00:00.000Z',
      type: 'file.changed',
      payload: {
        sessionId: 's-1',
        path: 'a.ts',
        kind: 'edit',
        at: '2026-01-01T00:00:00.000Z',
      },
    });
    view.refresh();
    await Promise.resolve();
    await Promise.resolve();
    expect(invoke).toHaveBeenCalledTimes(2);
  });

  it('handles revert confirmation, conflict force checkbox, and revert error path', async () => {
    setLocale('en');
    vi.stubGlobal('document', { createElement: (tag: string) => new FakeEl(tag) });

    const title = new FakeEl('h2');
    const body = new FakeEl('div');
    const store = new AgentStore();
    const changeItem = {
      sessionId: 's-1',
      path: 'src/index.ts',
      kind: 'edit' as const,
      via: 'bash' as const,
      diff: '-old\n+new',
      revertible: true,
      conflict: true,
    };

    const invoke = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, data: { git: true, changes: [changeItem] } })
      .mockResolvedValueOnce({ ok: false, error: { code: 'conflict', message: 'dirty' } })
      .mockResolvedValueOnce({ ok: true, data: { conflicts: [] } })
      .mockResolvedValueOnce({ ok: true, data: { git: true, changes: [] } });

    const ctx: PanelContext = {
      title: title as unknown as HTMLElement,
      body: body as unknown as HTMLElement,
      bridge: { demo: false, invoke, onEvent: () => () => {} } as unknown as Bridge,
      store,
      nameOf: () => 'Kamol',
      kind: () => 'changes',
      render: () => view.render(),
    };

    const view = createChangesView(ctx);
    view.open();
    await Promise.resolve();
    await Promise.resolve();

    // Enter confirmation for single change.
    const revertBtn = findAll(body, (n) => n.textContent === DICTS.en['changes.revert'])[0]!;
    revertBtn.click();
    expect(findAll(body, (n) => n.textContent === DICTS.en['changes.confirmTitle'])).toHaveLength(1);

    // Check force box and click confirm -> first call fails, shows alert & re-enables confirm.
    const forceBox = findAll(body, (n) => n.tagName === 'INPUT')[0]!;
    forceBox.checked = true;
    const confirmBtn = findAll(body, (n) => n.textContent === DICTS.en['changes.confirm'])[0]!;
    confirmBtn.click();
    await Promise.resolve();
    expect(invoke).toHaveBeenLastCalledWith('change.revert', {
      sessionId: 's-1',
      paths: ['src/index.ts'],
      force: true,
    });
    expect(confirmBtn.disabled).toBe(false);
    expect(findAll(body, (n) => n.attrs['role'] === 'alert')[0]!.hidden).toBe(false);

    // Second confirm succeeds and reloads change list.
    confirmBtn.click();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    expect(invoke).toHaveBeenCalledTimes(4);
    expect(findAll(body, (n) => n.className === 'notice')).toHaveLength(1);
  });

  it('shows loadError alert when change.list fails', async () => {
    setLocale('en');
    vi.stubGlobal('document', { createElement: (tag: string) => new FakeEl(tag) });

    const title = new FakeEl('h2');
    const body = new FakeEl('div');
    const store = new AgentStore();
    const invoke = vi.fn().mockResolvedValue({ ok: false, error: { code: 'internal', message: 'git failed' } });
    const ctx: PanelContext = {
      title: title as unknown as HTMLElement,
      body: body as unknown as HTMLElement,
      bridge: { demo: false, invoke, onEvent: () => () => {} } as unknown as Bridge,
      store,
      nameOf: (id) => id,
      kind: () => 'changes',
      render: () => view.render(),
    };

    const view = createChangesView(ctx);
    view.open();
    await Promise.resolve();
    await Promise.resolve();
    expect(findAll(body, (n) => n.attrs['role'] === 'alert')).toHaveLength(1);
  });
});
