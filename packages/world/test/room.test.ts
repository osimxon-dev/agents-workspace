import { describe, expect, it } from 'vitest';
import { computeLayout, WALL_H } from '../src/layout.js';
import { drawBand, drawFloor, drawWall, drawZone, wallPlan } from '../src/room.js';

function mockCtx() {
  const rects: { x: number; y: number; w: number; h: number }[] = [];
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
      rects.push({ x, y, w, h });
    },
    drawImage(_img: unknown, ...args: number[]) {
      images.push(args);
    },
  } as unknown as CanvasRenderingContext2D;
  return { ctx, rects, images };
}

describe('wallPlan', () => {
  it('places board on wide rooms and falls back to poster or omits it on narrower rooms', () => {
    const wide = computeLayout(1440, 848, 12);
    const widePlan = wallPlan(wide);
    expect(widePlan.shelf).toBe(4);
    expect(widePlan.board).not.toBeNull();
    expect(widePlan.poster).toBeNull();
    expect(widePlan.cork).not.toBeNull();

    const mid = computeLayout(1440, 848, 6);
    const midPlan = wallPlan(mid);
    expect(midPlan.board).toBeNull();
    expect(midPlan.poster).not.toBeNull();

    const narrow = computeLayout(375, 640, 2);
    const narrowPlan = wallPlan(narrow);
    expect(narrowPlan.board).toBeNull();
    expect(narrowPlan.cork).toBeNull();
  });
});

describe('room drawing primitives', () => {
  it('drawFloor covers the floor below WALL_H and stays within canvas bounds', () => {
    const L = computeLayout(900, 600, 4);
    const { ctx, rects } = mockCtx();
    drawFloor(ctx, L);
    expect(rects[0]).toEqual({ x: 0, y: WALL_H, w: L.lw, h: L.lh - WALL_H });
    expect(rects.every((r) => r.y >= WALL_H)).toBe(true);
  });

  it('drawWall, drawZone, and drawBand draw code-only furniture and optional AssetPack props', () => {
    const L = computeLayout(1440, 848, 12);
    const Lband = computeLayout(400, 800, 2);
    const { ctx, rects, images } = mockCtx();
    const tasks = [
      { id: '1', title: 'Plan', status: 'done' },
      { id: '2', title: 'Code', status: 'running' },
    ];
    drawWall(ctx, L, tasks, 0, true);
    drawZone(ctx, L, 0, true);
    drawBand(ctx, Lband, 0, true);
    expect(rects.length).toBeGreaterThan(100);
    expect(images.length).toBe(0);

    const withPack = mockCtx();
    const pack = { body: {}, outfits: [], hairs: {}, props: {}, loaded: 1, total: 1 } as never;
    drawWall(withPack.ctx, L, [], 1000, false, pack);
    drawZone(withPack.ctx, Lband, 1000, false, pack);
    drawBand(withPack.ctx, Lband, 1000, false, pack);
    expect(withPack.images.length).toBeGreaterThan(0);
  });
});
