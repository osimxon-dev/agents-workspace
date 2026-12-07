import { describe, expect, it } from 'vitest';
import {
  DIR_COL,
  FRAME,
  GROUP,
  Wardrobe,
  appearanceFor,
  drawFrame,
  lookDistance,
  type Character,
} from '../src/sprites.js';

describe('sprites constants and appearanceFor', () => {
  it('defines 24-column sheet layout (4 directions x 6 frames of 32px)', () => {
    expect(FRAME).toBe(32);
    expect(GROUP).toBe(6);
    expect(DIR_COL).toEqual({ S: 0, E: 6, N: 12, W: 18 });
  });

  it('produces valid bounds for skin, hair, outfit, pants, and stable key', () => {
    for (const id of ['alpha', 'beta', 'gamma', 'delta', 'epsilon']) {
      const a = appearanceFor(id, 'coordinator');
      expect(a.skin).toBeGreaterThanOrEqual(0);
      expect(a.skin).toBeLessThan(6);
      expect([1, 3, 4, 5]).toContain(a.outfit);
      if (a.hair.sheet === 'a') {
        expect(a.hair.row).toBeGreaterThanOrEqual(0);
        expect(a.hair.row).toBeLessThan(8);
      } else {
        expect([0, 2, 3, 4]).toContain(a.hair.row);
      }
      expect(a.pants).toMatch(/^#[0-9a-f]{6}$/);
      expect(a.key).toBe(`${a.skin}:${a.hair.sheet}${a.hair.row}:${a.outfit}:${a.pants}`);
      expect(appearanceFor(id, 'reviewer')).toEqual(a);
    }
  });
});

describe('lookDistance and Wardrobe', () => {
  it('computes distance 0..3 across skin, hair, and outfit', () => {
    const a = { skin: 0, hair: { sheet: 'a' as const, row: 1 }, outfit: 1, pants: '#000', key: 'k1' };
    const same = { ...a, pants: '#fff', key: 'k2' };
    const diffHairRow = { ...a, hair: { sheet: 'a' as const, row: 2 } };
    const diffHairSheet = { ...a, hair: { sheet: 'b' as const, row: 1 } };
    const allDiff = { skin: 2, hair: { sheet: 'b' as const, row: 3 }, outfit: 4, pants: '#000', key: 'k3' };

    expect(lookDistance(a, same)).toBe(0);
    expect(lookDistance(a, diffHairRow)).toBe(1);
    expect(lookDistance(a, diffHairSheet)).toBe(1);
    expect(lookDistance(a, allDiff)).toBe(3);
  });

  it('keeps Wardrobe assignments immutable for each id and separates peers', () => {
    const w = new Wardrobe();
    const first = w.get('worker-a');
    const second = w.get('worker-b');
    expect(lookDistance(first, second)).toBeGreaterThanOrEqual(2);
    expect(w.get('worker-a')).toBe(first);
  });

  it('drawFrame wraps negative and overflow frames modulo GROUP into the direction slice', () => {
    const calls: number[][] = [];
    const ctx = {
      drawImage: (_img: unknown, ...args: number[]) => {
        calls.push(args);
      },
    } as unknown as CanvasRenderingContext2D;
    const ch = { sheet: {} as HTMLCanvasElement, skin: '#aaa', sleeve: '#bbb', pants: '#ccc' } satisfies Character;

    drawFrame(ctx, ch, 'E', -1, 10.4, 20.6, 5, 12);
    drawFrame(ctx, ch, 'W', 7, 1, 2);

    expect(calls[0]).toEqual([(6 + 5) * FRAME, 5, FRAME, 12, 10, 26, FRAME, 12]);
    expect(calls[1]).toEqual([(18 + 1) * FRAME, 0, FRAME, FRAME, 1, 2, FRAME, FRAME]);
  });
});
