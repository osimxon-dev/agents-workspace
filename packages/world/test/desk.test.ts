import { describe, expect, it } from 'vitest';
import { agentStatus, type AgentSession } from '@agentlounge/shared';
import { drawDesk } from '../src/desk.js';
import { LOOKS } from '../src/people.js';
import type { Character } from '../src/sprites.js';

function mockCtx() {
  const rects: { fillStyle: string; x: number; y: number; w: number; h: number }[] = [];
  const images: number[][] = [];
  let fillStyle = '';
  const ctx = {
    get fillStyle() {
      return fillStyle;
    },
    set fillStyle(v: string) {
      fillStyle = v;
    },
    fillRect(x: number, y: number, w: number, h: number) {
      rects.push({ fillStyle, x, y, w, h });
    },
    drawImage(_img: unknown, ...args: number[]) {
      images.push(args);
    },
  } as unknown as CanvasRenderingContext2D;
  return { ctx, rects, images };
}

const mkAgent = (status: AgentSession['status']): AgentSession => ({
  id: '00000000-0000-4000-8000-000000000001',
  name: 'Dev',
  role: 'coordinator',
  projectPath: '/repo',
  spriteKey: 'lead',
  status,
  isCoordinator: true,
  startedAt: '2026-12-06T10:00:00.000Z',
});

describe('drawDesk', () => {
  it('draws an empty workstation without throwing when unseated and no agent', () => {
    const { ctx, rects } = mockCtx();
    drawDesk(ctx, { seated: false, now: 0, still: true });
    expect(rects.length).toBeGreaterThan(20);
  });

  it('draws every agent status seated with code-drawn person and produces distinct pixels for active vs idle', () => {
    const counts = new Map<string, number>();
    for (const status of agentStatus.options) {
      const { ctx, rects } = mockCtx();
      drawDesk(ctx, {
        agent: mkAgent(status),
        look: LOOKS[0]!,
        mark: status === 'reading' ? 'lens' : 'pointer',
        seated: true,
        now: 1200,
        still: false,
      });
      counts.set(status, rects.length);
      expect(rects.length, status).toBeGreaterThan(40);
    }
    expect(counts.get('typing')).not.toBe(counts.get('idle'));
  });

  it('uses layered Character sprites instead of code-drawn head/torso when provided', () => {
    const { ctx, images } = mockCtx();
    const character: Character = {
      sheet: {} as HTMLCanvasElement,
      skin: '#f0c8a0',
      sleeve: '#4d78b8',
      pants: '#1a1a24',
    };
    drawDesk(ctx, {
      agent: mkAgent('typing'),
      look: LOOKS[0]!,
      character,
      seated: true,
      now: 500,
      still: false,
    });
    expect(images).toHaveLength(2);
    expect(images[0]![3]).toBe(10); // torso height
    expect(images[1]![3]).toBe(17); // head height
  });
});
