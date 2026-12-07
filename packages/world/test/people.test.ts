import { describe, expect, it } from 'vitest';
import { PAL } from '../src/palette.js';
import { LOOKS, SPRITE_KEYS, drawHead, drawWalker, hash, lookFor, px, roleMark } from '../src/people.js';

function mockCtx() {
  const rects: { fillStyle: string; x: number; y: number; w: number; h: number }[] = [];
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
  } as unknown as CanvasRenderingContext2D;
  return { ctx, rects };
}

describe('people helpers', () => {
  it('hashes deterministically and resolves known and unknown spriteKeys', () => {
    expect(hash('agent-1')).toBe(hash('agent-1'));
    expect(hash('agent-1')).not.toBe(hash('agent-2'));
    for (let i = 0; i < SPRITE_KEYS.length; i++) {
      expect(lookFor(SPRITE_KEYS[i]!)).toBe(LOOKS[i]);
    }
    expect(LOOKS).toContain(lookFor('custom-sprite-xyz'));
  });

  it('maps roles to expected RoleMark values', () => {
    expect(roleMark('coordinator')).toBe('pointer');
    expect(roleMark('frontend')).toBe('hoodie');
    expect(roleMark('backend')).toBe('hoodie');
    expect(roleMark('dev')).toBe('hoodie');
    expect(roleMark('reviewer')).toBe('lens');
    expect(roleMark('tests')).toBe('lens');
    expect(roleMark('analyst')).toBe('none');
  });

  it('draws px, head, and walker using only palette colours', () => {
    const paletteValues = new Set<string>(Object.values(PAL));
    const { ctx, rects } = mockCtx();
    px(ctx, 'red', 1.6, 2.4); // verify px rounds coordinates
    expect(rects[0]).toMatchObject({ fillStyle: PAL.red, x: 2, y: 2, w: 1, h: 1 });

    rects.length = 0;
    for (const dir of ['N', 'S', 'E', 'W'] as const) {
      drawHead(ctx, LOOKS[0]!, 'hoodie', 10, 10, dir, { down: true });
      drawWalker(ctx, LOOKS[1]!, 'pointer', 20, 40, dir, 0, true);
      drawWalker(ctx, LOOKS[2]!, 'lens', 30, 40, dir, 1, false);
    }
    expect(rects.length).toBeGreaterThan(50);
    for (const r of rects) {
      expect(paletteValues.has(r.fillStyle), r.fillStyle).toBe(true);
    }
  });
});
