import { describe, expect, it } from 'vitest';
import type { AgentSession } from '@agentlounge/shared';
import { GUEST_ALPHA, OfficeRenderer, hitTest, layoutFor } from '../src/draw.js';
import { PAL } from '../src/palette.js';
import { computeLayout } from '../src/layout.js';
import { Scene } from '../src/scene.js';

const mkAgent = (n: number, status: AgentSession['status'] = 'idle'): AgentSession => ({
  id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
  name: `A${n}`,
  role: 'dev',
  projectPath: '/repo',
  spriteKey: 'worker-1',
  status,
  isCoordinator: n === 1,
  startedAt: '2026-12-06T10:00:00.000Z',
});

describe('layoutFor and hitTest', () => {
  it('sizes layout according to scene maxSlot and ignores leaving agents in hitTest', () => {
    const sc = new Scene();
    sc.setAgents([mkAgent(1), mkAgent(2)], 0, true);
    const L = layoutFor(sc, 1200, 800, 2);
    expect(L.slots.length).toBeGreaterThanOrEqual(2);
    expect(hitTest(sc, L, L.slots[0]!.cx, L.slots[0]!.cy)).toBe(mkAgent(1).id);

    sc.setAgents([mkAgent(1)], 1000);
    expect(hitTest(sc, L, L.slots[1]!.cx, L.slots[1]!.cy)).toBeNull();
    expect(hitTest(sc, L, -10, -10)).toBeNull();
  });
});

describe('OfficeRenderer', () => {
  it('is a no-op in Node when document is undefined', () => {
    const renderer = new OfficeRenderer();
    const sc = new Scene();
    sc.setAgents([mkAgent(1, 'typing')], 0, true);
    const L = computeLayout(800, 600, 2);
    const main = {} as CanvasRenderingContext2D;
    expect(() => renderer.render(main, sc, L, 0, { reducedMotion: true, font: 'monospace' })).not.toThrow();
  });

  it('renders offscreen scene, walkers, bubbles, selection, and truncated activity text when document canvas is stubbed', () => {
    const fills: string[] = [];
    const texts: { text: string; x: number; y: number }[] = [];
    const makeCtx = () => ({
      imageSmoothingEnabled: true,
      fillStyle: '',
      font: '',
      textAlign: 'left',
      textBaseline: 'alphabetic',
      globalCompositeOperation: 'source-over',
      canvas: { width: 1440, height: 848 },
      save() {},
      restore() {},
      translate() {},
      setTransform() {},
      clearRect() {},
      fillRect() {
        fills.push(this.fillStyle);
      },
      drawImage() {},
      fillText(text: string, x: number, y: number) {
        texts.push({ text, x, y });
      },
      measureText(t: string) {
        return { width: t.length * 10 };
      },
      createRadialGradient() {
        return { addColorStop() {} };
      },
    });
    const origDoc = (globalThis as { document?: unknown }).document;
    (globalThis as { document?: unknown }).document = {
      createElement: () => ({ width: 0, height: 0, getContext: () => makeCtx() }),
    };
    try {
      const renderer = new OfficeRenderer();
      const sc = new Scene();
      const a1 = {
        ...mkAgent(1, 'waiting_permission'),
        activity: { tool: 'Bash', target: 'very/long/path/that/must/truncate/cleanly.ts' },
      };
      const a2 = mkAgent(2, 'starting');
      sc.setAgents([a1], 0, true);
      sc.setAgents([a1, a2], 100);
      const L = computeLayout(1440, 848, 2);
      const main = makeCtx() as unknown as CanvasRenderingContext2D;

      renderer.render(main, sc, L, 500, {
        reducedMotion: false,
        selectedId: a1.id,
        font: 'monospace',
        tasks: [{ id: 't1', title: 'Test', status: 'running' }],
        atmosphere: true,
      });

      expect(fills.length).toBeGreaterThan(50);
      expect(texts.some((t) => t.text === 'A1')).toBe(true);
      expect(texts.some((t) => t.text.startsWith('…'))).toBe(true);
    } finally {
      if (origDoc === undefined) delete (globalThis as { document?: unknown }).document;
      else (globalThis as { document?: unknown }).document = origDoc;
    }
  });
});

describe('guests (terminal sessions)', () => {
  it('draws a guest see-through with the orange "external" mark and its label; workers stay solid', () => {
    const fills: { style: string; alpha: number }[] = [];
    const texts: { text: string; style: string }[] = [];
    const makeCtx = () => ({
      imageSmoothingEnabled: true,
      fillStyle: '',
      globalAlpha: 1,
      font: '',
      textAlign: 'left',
      textBaseline: 'alphabetic',
      globalCompositeOperation: 'source-over',
      canvas: { width: 1440, height: 848 },
      save() {},
      restore() {},
      translate() {},
      setTransform() {},
      clearRect() {},
      fillRect() {
        fills.push({ style: this.fillStyle, alpha: this.globalAlpha });
      },
      drawImage() {},
      fillText(text: string) {
        texts.push({ text, style: this.fillStyle });
      },
      measureText(t: string) {
        return { width: t.length * 10 };
      },
      createRadialGradient() {
        return { addColorStop() {} };
      },
    });
    const origDoc = (globalThis as { document?: unknown }).document;
    (globalThis as { document?: unknown }).document = {
      createElement: () => ({ width: 0, height: 0, getContext: () => makeCtx() }),
    };
    try {
      const worker = mkAgent(1, 'typing');
      const guest = { ...mkAgent(2, 'idle'), name: 'site', role: 'guest' };
      const sc = new Scene();
      sc.setAgents([worker, guest], 0, true);
      const L = computeLayout(1440, 848, 2);
      const opts = { reducedMotion: true, font: 'monospace', atmosphere: false, guestLabel: 'tashqi' };

      new OfficeRenderer().render(makeCtx() as unknown as CanvasRenderingContext2D, sc, L, 5000, opts);
      expect(fills.some((f) => f.alpha === GUEST_ALPHA)).toBe(false); // no guest set: everyone solid
      expect(texts.some((t) => t.text === 'tashqi')).toBe(false);

      fills.length = 0;
      texts.length = 0;
      new OfficeRenderer().render(makeCtx() as unknown as CanvasRenderingContext2D, sc, L, 5000, {
        ...opts,
        guests: new Set([guest.id]),
      });
      expect(fills.some((f) => f.alpha === GUEST_ALPHA)).toBe(true);
      expect(fills.some((f) => f.style === PAL.orange && f.alpha === 1)).toBe(true); // the mark is drawn solid
      expect(texts).toContainEqual({ text: 'tashqi', style: PAL.orange });
      expect(texts).toContainEqual({ text: 'site', style: PAL.paper });
      expect(texts).toContainEqual({ text: 'A1', style: PAL.white });
      expect(hitTest(sc, L, L.slots[1]!.cx, L.slots[1]!.cy)).toBe(guest.id); // a click on a guest names it
    } finally {
      if (origDoc === undefined) delete (globalThis as { document?: unknown }).document;
      else (globalThis as { document?: unknown }).document = origDoc;
    }
  });
});
