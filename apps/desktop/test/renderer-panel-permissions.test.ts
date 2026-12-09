import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPermissionsView } from '../src/renderer/panels/permissions';
import type { PanelContext } from '../src/renderer/panels/context';
import { DICTS, setLocale } from '../src/renderer/i18n';
import type { Bridge } from '../src/renderer/ipc/bridge';
import { AgentStore } from '../src/renderer/state/store';

class FakeEl {
  tagName: string;
  className = '';
  textContent: string | null = null;
  type = '';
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

describe('panels/permissions', () => {
  it('renders empty state when there are no pending permissions', () => {
    setLocale('en');
    vi.stubGlobal('document', { createElement: (tag: string) => new FakeEl(tag) });

    const title = new FakeEl('h2');
    const body = new FakeEl('div');
    const store = new AgentStore();
    const ctx: PanelContext = {
      title: title as unknown as HTMLElement,
      body: body as unknown as HTMLElement,
      bridge: { demo: false, invoke: vi.fn(), onEvent: () => () => {} } as unknown as Bridge,
      store,
      nameOf: (id) => id,
      kind: () => 'permissions',
      render: vi.fn(),
    };

    const view = createPermissionsView(ctx);
    view.render();

    expect(title.textContent).toBe(DICTS.en['perm.title']);
    const texts = findAll(body, () => true).map((n) => n.textContent);
    expect(texts).toContain(DICTS.en['perm.empty']);
  });

  it('renders answerable and terminal-only requests, answers via bridge, and shows errors on failure', async () => {
    setLocale('en');
    vi.stubGlobal('document', { createElement: (tag: string) => new FakeEl(tag) });

    const title = new FakeEl('h2');
    const body = new FakeEl('div');
    const store = new AgentStore();
    store.apply({
      v: 1,
      seq: 1,
      ts: '2026-01-01T00:00:00.000Z',
      type: 'permission.requested',
      payload: {
        requestId: 'req-1',
        sessionId: 's-1',
        tool: 'Bash',
        summary: 'rm -rf dist',
        answerable: true,
        requestedAt: '2026-01-01T00:00:00.000Z',
      },
    });
    store.apply({
      v: 1,
      seq: 2,
      ts: '2026-01-01T00:00:01.000Z',
      type: 'permission.requested',
      payload: {
        requestId: 'req-2',
        sessionId: 's-2',
        tool: 'Edit',
        summary: 'src/app.ts',
        answerable: false,
        requestedAt: '2026-01-01T00:00:01.000Z',
      },
    });

    const invoke = vi.fn().mockResolvedValueOnce({ ok: false, error: { code: 'not_found', message: 'gone' } });
    const ctx: PanelContext = {
      title: title as unknown as HTMLElement,
      body: body as unknown as HTMLElement,
      bridge: { demo: false, invoke, onEvent: () => () => {} } as unknown as Bridge,
      store,
      nameOf: (id) => `Worker:${id}`,
      kind: () => 'permissions',
      render: () => view.render(),
    };

    const view = createPermissionsView(ctx);
    view.render();

    const buttons = findAll(body, (n) => n.tagName === 'BUTTON');
    expect(buttons).toHaveLength(2);
    expect(findAll(body, (n) => n.textContent === DICTS.en['perm.terminalOnly'])).toHaveLength(1);

    // Click Allow -> bridge fails -> error alert rendered for req-1.
    buttons[0]!.click();
    await Promise.resolve();
    expect(invoke).toHaveBeenCalledWith('permission.answer', { requestId: 'req-1', allow: true });
    const alerts = findAll(body, (n) => n.attrs['role'] === 'alert');
    expect(alerts).toHaveLength(1);
    expect(alerts[0]!.textContent).toBeTruthy();

    // Click Deny -> bridge succeeds.
    invoke.mockResolvedValueOnce({ ok: true, data: {} });
    const buttonsAfter = findAll(body, (n) => n.tagName === 'BUTTON');
    buttonsAfter[1]!.click();
    await Promise.resolve();
    expect(invoke).toHaveBeenCalledWith('permission.answer', { requestId: 'req-1', allow: false });
  });
});
