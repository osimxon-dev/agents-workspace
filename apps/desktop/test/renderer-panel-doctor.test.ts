import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDoctorView } from '../src/renderer/panels/doctor';
import type { PanelContext } from '../src/renderer/panels/context';
import { DICTS, setLocale } from '../src/renderer/i18n';
import type { Bridge } from '../src/renderer/ipc/bridge';
import type { AgentStore } from '../src/renderer/state/store';

class FakeEl {
  tagName: string;
  className = '';
  textContent: string | null = null;
  type = '';
  disabled = false;
  dataset: Record<string, string> = {};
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

describe('panels/doctor', () => {
  it('runs doctor.run on first open, renders checks, and toggles global_hooks explanation', async () => {
    setLocale('en');
    vi.stubGlobal('document', { createElement: (tag: string) => new FakeEl(tag) });

    const title = new FakeEl('h2');
    const body = new FakeEl('div');
    const invoke = vi.fn().mockResolvedValue({
      ok: true,
      data: {
        checks: [
          { id: 'claude_installed', ok: true, detail: '/usr/bin/claude' },
          { id: 'global_hooks', ok: false, detail: 'other hooks found' },
        ],
      },
    });
    let currentKind: 'doctor' | null = 'doctor';
    const renderCalls = vi.fn(() => view.render());
    const ctx: PanelContext = {
      title: title as unknown as HTMLElement,
      body: body as unknown as HTMLElement,
      bridge: { demo: false, invoke, onEvent: () => () => {} } as unknown as Bridge,
      store: {} as AgentStore,
      nameOf: (id) => id,
      kind: () => currentKind,
      render: renderCalls,
    };

    const view = createDoctorView(ctx);
    view.open();
    // Second open while checks exist does not re-run.
    await Promise.resolve();
    await Promise.resolve();
    view.open();
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(invoke).toHaveBeenCalledWith('doctor.run', {});

    const rows = findAll(body, (n) => n.className === 'check-row');
    expect(rows).toHaveLength(2);
    expect(rows[0]!.dataset['ok']).toBe('true');
    expect(rows[1]!.dataset['ok']).toBe('false');

    // Explain toggle for failing global_hooks.
    const explainBtn = findAll(rows[1]!, (n) => n.tagName === 'BUTTON')[0]!;
    expect(explainBtn.attrs['aria-expanded']).toBe('false');
    explainBtn.click();
    expect(findAll(body, (n) => n.className === 'explain')).toHaveLength(1);

    const hideBtn = findAll(body, (n) => n.textContent === DICTS.en['doctor.hide'])[0]!;
    expect(hideBtn.attrs['aria-expanded']).toBe('true');
    hideBtn.click();
    expect(findAll(body, (n) => n.className === 'explain')).toHaveLength(0);

    // Does not call ctx.render() when panel is closed.
    currentKind = null;
    const prevCalls = renderCalls.mock.calls.length;
    findAll(body, (n) => n.textContent === DICTS.en['doctor.run'])[0]!.click();
    await Promise.resolve();
    await Promise.resolve();
    expect(renderCalls.mock.calls.length).toBe(prevCalls);
  });

  it('shows alerts when doctor.run or logs.open fails', async () => {
    setLocale('en');
    vi.stubGlobal('document', { createElement: (tag: string) => new FakeEl(tag) });

    const title = new FakeEl('h2');
    const body = new FakeEl('div');
    const invoke = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, error: { code: 'internal', message: 'doctor failed' } })
      .mockResolvedValueOnce({ ok: false, error: { code: 'internal', message: 'cannot open log' } });

    const ctx: PanelContext = {
      title: title as unknown as HTMLElement,
      body: body as unknown as HTMLElement,
      bridge: { demo: false, invoke, onEvent: () => () => {} } as unknown as Bridge,
      store: {} as AgentStore,
      nameOf: (id) => id,
      kind: () => 'doctor',
      render: () => view.render(),
    };

    const view = createDoctorView(ctx);
    view.open();
    await Promise.resolve();
    await Promise.resolve();

    expect(findAll(body, (n) => n.attrs['role'] === 'alert')).toHaveLength(1);

    const openLogBtn = findAll(body, (n) => n.textContent === DICTS.en['doctor.openLog'])[0]!;
    openLogBtn.click();
    await Promise.resolve();
    expect(invoke).toHaveBeenLastCalledWith('logs.open', {});
    expect(findAll(body, (n) => n.attrs['role'] === 'alert')).toHaveLength(2);
  });
});
