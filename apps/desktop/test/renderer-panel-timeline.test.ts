import type { AgentEvent } from '@agentlounge/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createTimelineView } from '../src/renderer/panels/timeline';
import type { PanelContext } from '../src/renderer/panels/context';
import { DICTS, setLocale } from '../src/renderer/i18n';
import type { Bridge } from '../src/renderer/ipc/bridge';
import { AgentStore } from '../src/renderer/state/store';

class FakeEl {
  tagName: string;
  className = '';
  textContent: string | null = null;
  value = '';
  selected = false;
  scrollTop = 0;
  dateTime = '';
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

  change(val: string): void {
    this.value = val;
    for (const fn of this.listeners.get('change') ?? []) fn();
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

describe('panels/timeline', () => {
  it('seeds open permissions, loads chat.history once, filters live events, and supports worker/kind filters', async () => {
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
        requestId: 'p-1',
        sessionId: 's-1',
        tool: 'Bash',
        summary: 'ls',
        answerable: true,
        requestedAt: '2026-01-01T00:00:00.000Z',
      },
    });

    const invoke = vi.fn().mockResolvedValue({
      ok: true,
      data: [{ id: 'm-1', from: 'user', to: 'all', text: 'Hi team', at: '2026-01-01T00:00:02.000Z' }],
    });

    let currentKind: 'timeline' | null = 'timeline';
    const ctx: PanelContext = {
      title: title as unknown as HTMLElement,
      body: body as unknown as HTMLElement,
      bridge: { demo: false, invoke, onEvent: () => () => {} } as unknown as Bridge,
      store,
      nameOf: (id) => (id === 's-1' ? 'Kamol' : id),
      kind: () => currentKind,
      render: () => view.render(),
    };

    const view = createTimelineView(ctx);
    view.open();
    await Promise.resolve();
    await Promise.resolve();
    // Second open does not re-fetch chat.history.
    view.open();
    expect(invoke).toHaveBeenCalledTimes(1);

    // Non-timeline event is ignored; timeline event triggers render when open.
    view.handleEvent({
      v: 1,
      seq: 2,
      ts: '2026-01-01T00:00:03.000Z',
      type: 'usage.updated',
      payload: { inputTokens: 1, outputTokens: 1 },
    } as AgentEvent);
    view.handleEvent({
      v: 1,
      seq: 3,
      ts: '2026-01-01T00:00:04.000Z',
      type: 'task.updated',
      payload: { id: 't-1', title: 'Build', status: 'done', assigneeId: 's-1' },
    } as AgentEvent);

    const rows = findAll(body, (n) => n.className === 'timeline-row');
    expect(rows.length).toBeGreaterThanOrEqual(3);

    // Filter by kind = 'chat' -> only chat row remains.
    const selects = findAll(body, (n) => n.tagName === 'SELECT');
    expect(selects).toHaveLength(2);
    selects[1]!.change('chat');
    const chatRows = findAll(body, (n) => n.className === 'timeline-row');
    expect(chatRows).toHaveLength(1);

    // Filter by worker = 's-1' while kind = 'chat' (user message has workerId 'user') -> emptyFiltered.
    const selectsAfter = findAll(body, (n) => n.tagName === 'SELECT');
    selectsAfter[0]!.change('s-1');
    expect(findAll(body, (n) => n.textContent === DICTS.en['timeline.emptyFiltered'])).toHaveLength(1);

    // Closed panel does not throw on handleEvent.
    currentKind = null;
    view.handleEvent({
      v: 1,
      seq: 4,
      ts: '2026-01-01T00:00:05.000Z',
      type: 'chat.message',
      payload: { id: 'm-2', from: 's-1', to: 'all', text: 'Done', at: '2026-01-01T00:00:05.000Z' },
    } as AgentEvent);
  });
});
