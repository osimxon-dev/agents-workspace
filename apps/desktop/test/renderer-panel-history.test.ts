import type { HistoryEntry } from '@agentlounge/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DICTS, setLocale } from '../src/renderer/i18n';
import { createHistoryView } from '../src/renderer/panels/history';
import type { PanelContext } from '../src/renderer/panels/context';

class FakeEl {
  tagName: string;
  className = '';
  textContent: string | null = null;
  disabled = false;
  type = '';
  dataset: Record<string, string> = {};
  style: Record<string, string> = {};
  classList = { add: (): void => {} };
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
    this.listeners.set(ev, [...(this.listeners.get(ev) ?? []), fn]);
  }
  click(): void {
    for (const fn of this.listeners.get('click') ?? []) fn();
  }
}
const all = (n: FakeEl): FakeEl[] => [n, ...n.children.flatMap(all)];
const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

afterEach(() => {
  setLocale('uz');
  vi.unstubAllGlobals();
});

const entry = (id: string, name: string, endedAt?: string): HistoryEntry => ({
  id,
  name,
  role: 'worker',
  projectPath: `/work/${name}`,
  spriteKey: 'worker-1',
  isCoordinator: false,
  startedAt: '2026-12-08T09:00:00.000Z',
  ...(endedAt ? { endedAt } : {}),
});

function setup(list: HistoryEntry[], resumeResult: unknown = { ok: true, data: {} }) {
  setLocale('en');
  vi.stubGlobal('document', { createElement: (tag: string) => new FakeEl(tag) });
  const title = new FakeEl('h2');
  const body = new FakeEl('div');
  let rows = [...list];
  const invoke = vi.fn(async (cmd: string, input: { sessionId?: string }) => {
    if (cmd === 'history.list') return { ok: true, data: rows };
    if (cmd === 'history.remove') {
      rows = rows.filter((r) => r.id !== input.sessionId);
      return { ok: true, data: {} };
    }
    if (cmd === 'agent.resume') return resumeResult;
    throw new Error(cmd);
  });
  const ctx = {
    title,
    body,
    bridge: { invoke },
    store: {},
    nameOf: (id: string) => id,
    kind: () => 'history' as const,
    render: () => view.render(),
  } as unknown as PanelContext;
  const view = createHistoryView(ctx);
  return { view, title, body, invoke };
}

describe('panels/history', () => {
  it('lists name, folder and last activity of each worker, with Reopen and Remove', async () => {
    const { view, title, body, invoke } = setup([entry('a', 'Ada', '2026-12-08T11:20:00.000Z'), entry('b', 'Bo')]);
    view.open();
    view.render();
    await flush();
    expect(invoke).toHaveBeenCalledWith('history.list', {});
    expect(title.textContent).toBe(DICTS.en['history.title']);
    const rows = all(body).filter((n) => n.className === 'history-row');
    expect(rows).toHaveLength(2);
    const text = all(rows[0]!).map((n) => n.textContent ?? '');
    expect(text).toContain('Ada');
    expect(text).toContain('/work/Ada');
    expect(text.some((s) => s.startsWith('Last active:'))).toBe(true);
    expect(all(rows[0]!).filter((n) => 'historyResume' in n.dataset)).toHaveLength(1);
    expect(all(rows[0]!).filter((n) => 'historyRemove' in n.dataset)).toHaveLength(1);
  });

  it('shows an empty text when there is no history', async () => {
    const { view, body } = setup([]);
    view.open();
    await flush();
    expect(all(body).some((n) => n.textContent === DICTS.en['history.empty'])).toBe(true);
  });

  it('Reopen calls agent.resume with the same id and drops the row', async () => {
    const { view, body, invoke } = setup([entry('a', 'Ada')]);
    view.open();
    await flush();
    all(body)
      .find((n) => 'historyResume' in n.dataset)!
      .click();
    await flush();
    expect(invoke).toHaveBeenCalledWith('agent.resume', { sessionId: 'a' });
    expect(all(body).filter((n) => n.className === 'history-row')).toHaveLength(0);
  });

  it('a failed reopen keeps the row and says why (no saved conversation)', async () => {
    const { view, body } = setup([entry('a', 'Ada')], {
      ok: false,
      error: { code: 'not_found', message: 'x', reason: 'no_transcript' },
    });
    view.open();
    await flush();
    all(body)
      .find((n) => 'historyResume' in n.dataset)!
      .click();
    await flush();
    expect(all(body).filter((n) => n.className === 'history-row')).toHaveLength(1);
    const err = all(body).find((n) => n.className === 'form-error');
    expect(err?.textContent).toBe(DICTS.en['err.no_transcript']);
  });

  it('Remove calls history.remove and drops the row', async () => {
    const { view, body, invoke } = setup([entry('a', 'Ada'), entry('b', 'Bo')]);
    view.open();
    await flush();
    all(body)
      .find((n) => 'historyRemove' in n.dataset)!
      .click();
    await flush();
    expect(invoke).toHaveBeenCalledWith('history.remove', { sessionId: 'a' });
    expect(all(body).filter((n) => n.className === 'history-row')).toHaveLength(1);
  });
});
