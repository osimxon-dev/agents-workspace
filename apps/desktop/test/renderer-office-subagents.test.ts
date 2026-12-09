import type { SubAgent } from '@agentlounge/shared';
import type { Layout, Scene } from '@agentlounge/world';
import { describe, expect, it, vi } from 'vitest';
import { SUBAGENTS_SHOWN } from '../src/renderer/agents/subagents';
import { createSubagentPainter, subagentAt, type SubagentHit } from '../src/renderer/office/subagents';

function fakeCtx() {
  return {
    imageSmoothingEnabled: true,
    globalAlpha: 1,
    fillStyle: '',
    font: '',
    textBaseline: '',
    textAlign: '',
    save: vi.fn(),
    restore: vi.fn(),
    setTransform: vi.fn(),
    fillRect: vi.fn(),
    fillText: vi.fn(),
    measureText: vi.fn((text: string) => ({ width: text.length * 10 })),
  } as unknown as CanvasRenderingContext2D;
}

function makeSub(id: string, status: SubAgent['status'] = 'running'): SubAgent {
  return {
    id,
    parentId: 'a-1',
    description: `Task ${id}`,
    status,
  };
}

function makeLayout(): Layout {
  return {
    k: 4,
    dpr: 2,
    w: 800,
    h: 600,
    slots: [{ ox: 100, oy: 100 }],
  } as unknown as Layout;
}

function makeScene(people: ReturnType<Scene['list']>, progressVal = 1): Scene {
  return {
    list: () => people,
    progress: () => progressVal,
  } as unknown as Scene;
}

describe('office/subagents', () => {
  it('returns empty hits when subagents map is empty or person is walking/leaving', () => {
    const painter = createSubagentPainter();
    const ctx = fakeCtx();
    const layout = makeLayout();
    const person = { agent: { id: 'a-1', role: 'coder' }, slot: 0 } as unknown as ReturnType<Scene['list']>[number];

    expect(
      painter.paint(ctx, makeScene([person]), layout, 1000, {
        subagents: new Map(),
        assets: null,
        reducedMotion: false,
        font: 'monospace',
      }),
    ).toEqual([]);

    // Walking (progress < 1) -> skipped
    const subs = new Map([['a-1', [makeSub('sub-1')]]]);
    expect(
      painter.paint(ctx, makeScene([person], 0.5), layout, 1000, {
        subagents: subs,
        assets: null,
        reducedMotion: false,
        font: 'monospace',
      }),
    ).toEqual([]);

    // Leaving -> skipped
    const leaving = { agent: { id: 'a-1', role: 'coder' }, slot: 0, leavingAt: 900 } as unknown as ReturnType<
      Scene['list']
    >[number];
    expect(
      painter.paint(ctx, makeScene([leaving], 1), layout, 1000, {
        subagents: subs,
        assets: null,
        reducedMotion: false,
        font: 'monospace',
      }),
    ).toEqual([]);
  });

  it('draws mini figures and +N overflow tag when subagents exceed SUBAGENTS_SHOWN', () => {
    const painter = createSubagentPainter();
    const ctx = fakeCtx();
    const layout = makeLayout();
    const person = { agent: { id: 'a-1', role: 'coder' }, slot: 0 } as unknown as ReturnType<Scene['list']>[number];
    const list = Array.from({ length: SUBAGENTS_SHOWN + 2 }, (_, i) =>
      makeSub(`sub-${i}`, i === 0 ? 'starting' : 'running'),
    );

    const hits = painter.paint(ctx, makeScene([person]), layout, 1000, {
      subagents: new Map([['a-1', list]]),
      assets: null,
      reducedMotion: true,
      font: 'monospace',
    });

    expect(hits).toHaveLength(SUBAGENTS_SHOWN + 1);
    const more = hits[hits.length - 1]!;
    expect(more.more).toBe(true);
    expect(more.items).toHaveLength(2);
    expect(ctx.fillText).toHaveBeenCalledWith('+2', expect.any(Number), expect.any(Number));
  });

  it('subagentAt returns the topmost matching hit or null', () => {
    const a: SubagentHit = { x: 10, y: 10, w: 20, h: 20, parentId: 'p', items: [], more: false };
    const b: SubagentHit = { x: 15, y: 15, w: 20, h: 20, parentId: 'p', items: [], more: true };
    expect(subagentAt([a, b], 18, 18)).toBe(b);
    expect(subagentAt([a, b], 11, 11)).toBe(a);
    expect(subagentAt([a, b], 100, 100)).toBeNull();
  });
});
