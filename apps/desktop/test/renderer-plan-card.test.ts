import type { PlanInfo } from '@agentlounge/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mountPlanCard } from '../src/renderer/chat/planCard';
import { setLocale } from '../src/renderer/i18n';
import type { Bridge } from '../src/renderer/ipc/bridge';

class FakeEl {
  tagName: string;
  className = '';
  textContent: string | null = null;
  hidden = false;
  disabled = false;
  dataset: Record<string, string> = {};
  children: FakeEl[] = [];
  listeners = new Map<string, Array<() => void>>();

  constructor(tag: string) {
    this.tagName = tag.toUpperCase();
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

function makePlan(status: PlanInfo['status'] = 'proposed'): PlanInfo {
  return {
    id: 'plan-1',
    status,
    at: '2026-01-01T00:00:00.000Z',
    tasks: [
      {
        id: 't1',
        key: 't1',
        title: 'Write tests',
        status: 'proposed',
        brief: 'Add unit tests for renderer',
        acceptance: 'All pass',
        dependsOn: [],
      },
      {
        id: 't2',
        key: 't2',
        title: 'Run CI',
        status: 'running',
        brief: '',
        acceptance: '',
        dependsOn: [],
      },
    ],
  };
}

afterEach(() => {
  setLocale('uz');
  vi.unstubAllGlobals();
});

describe('chat/planCard', () => {
  it('renders plan tasks, shows approve button only when proposed, and handles approve success and error', async () => {
    setLocale('en');
    vi.stubGlobal('document', {
      createElement: (tag: string) => new FakeEl(tag),
    });

    const parts = new Map<string, FakeEl>([
      ['[data-plan]', new FakeEl('section')],
      ['[data-plan-title]', new FakeEl('h3')],
      ['[data-plan-status]', new FakeEl('span')],
      ['[data-plan-hint]', new FakeEl('p')],
      ['[data-plan-tasks]', new FakeEl('ol')],
      ['[data-plan-error]', new FakeEl('p')],
      ['[data-plan-approve]', new FakeEl('button')],
    ]);
    const root = {
      querySelector: (sel: string) => parts.get(sel) ?? null,
    } as unknown as HTMLElement;

    let resolveApprove!: (
      res: { ok: true; data: Record<string, never> } | { ok: false; error: { code: 'conflict'; message: string } },
    ) => void;
    const invoke = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveApprove = resolve;
        }),
    );
    const bridge = { demo: false, invoke, onEvent: () => () => {} } as unknown as Bridge;
    const announce = vi.fn();

    const card = mountPlanCard(root, bridge, announce);
    // Before set(), render() keeps planEl hidden.
    card.render();
    expect(parts.get('[data-plan]')!.hidden).toBe(true);

    // Setting a proposed plan shows the card, tasks (with brief & acceptance), and approve button.
    card.set(makePlan('proposed'));
    expect(parts.get('[data-plan]')!.hidden).toBe(false);
    expect(parts.get('[data-plan]')!.dataset['status']).toBe('proposed');
    expect(parts.get('[data-plan-approve]')!.hidden).toBe(false);
    expect(parts.get('[data-plan-tasks]')!.children).toHaveLength(2);
    expect(parts.get('[data-plan-tasks]')!.children[0]!.children).toHaveLength(3); // line + brief + acceptance
    expect(parts.get('[data-plan-tasks]')!.children[1]!.children).toHaveLength(1); // line only

    // Clicking approve disables button and ignores duplicate clicks while in flight.
    const approveBtn = parts.get('[data-plan-approve]')!;
    approveBtn.click();
    approveBtn.click();
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(invoke).toHaveBeenCalledWith('plan.approve', { planId: 'plan-1' });
    expect(approveBtn.disabled).toBe(true);

    // Failed approve reveals error and announces it.
    resolveApprove({ ok: false, error: { code: 'conflict', message: 'stale' } });
    await Promise.resolve();
    expect(approveBtn.disabled).toBe(false);
    expect(parts.get('[data-plan-error]')!.hidden).toBe(false);
    expect(announce).toHaveBeenCalledTimes(1);

    // Approved plan hides hint and approve button.
    card.set(makePlan('approved'));
    expect(parts.get('[data-plan-hint]')!.hidden).toBe(true);
    expect(parts.get('[data-plan-approve]')!.hidden).toBe(true);
  });
});
