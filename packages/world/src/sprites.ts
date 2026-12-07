// Layered characters (MetroCity free pack): shadow -> body (skin) -> outfit -> hair or cap.
// The renderer decodes the PNGs and hands them in as an AssetPack; this module never loads files, so it stays testable in Node.
// When there is no pack, callers fall back to the code-drawn people in people.ts.
import { hash } from './people.js';
import type { Dir } from './layout.js';

export const FRAME = 32;
/** Frames per direction group in the sheets (24 columns = S, E, N, W x 6 frames). */
export const GROUP = 6;
export const DIR_COL: Record<Dir, number> = { S: 0, E: 6, N: 12, W: 18 };

type Img = CanvasImageSource;
export interface AssetPack {
  body: Img; // Character Model.png: 6 skin rows x 24 frames
  outfits: Img[]; // Outfit1..6: 1 row x 24 frames
  hairs: Img; // Hairs.png: 8 styles x 24 frames
  hairs2?: Img; // MetroCity 2.0 Hair.png: 5 rows (row 1 is an accessory strip, skipped)
  shadow?: Img;
  props?: Img; // office-tilemap.png, 160x160
  loaded: number;
  total: number;
}

export interface Appearance {
  skin: number; // body row 0..5
  hair: { sheet: 'a' | 'b'; row: number };
  outfit: number; // index into the pack outfits
  pants: string; // CSS colour painted over the legs when the outfit has none
  /** Stable key for caching. */
  key: string;
}

const OUTFITS = [1, 3, 4, 5]; // Outfit1 is plain white (ghostly on pale skin), Outfit3 is nearly bare skin
const HAIR_ROWS_B = [0, 2, 3, 4];
const PANTS = ['#26324a', '#3a3a44', '#4d3a2a', '#33473a', '#52334a'];
const HAS_LEGS = new Set([4, 5]); // outfits that already include trousers

function mix(h: number): number {
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/** Same id, same look, always. Derived from the agent id (not from spriteKey) so every agent differs. */
export function appearanceFor(id: string, role = ''): Appearance {
  const h = mix(hash(id));
  const h2 = mix(h ^ 0x9e3779b9);
  const skin = h % 6;
  const hairIdx = h2 % (8 + HAIR_ROWS_B.length);
  const hair =
    hairIdx < 8 ? { sheet: 'a' as const, row: hairIdx } : { sheet: 'b' as const, row: HAIR_ROWS_B[hairIdx - 8]! };
  const outfit = OUTFITS[(h >>> 8) % OUTFITS.length]!;
  const pants = PANTS[(h2 >>> 9) % PANTS.length]!;
  void role; // the coordinator is marked by the pointer stick (desk.ts), not by a different body
  return { skin, hair, outfit, pants, key: `${skin}:${hair.sheet}${hair.row}:${outfit}:${pants}` };
}

/** How many of skin, hair and outfit differ between two looks. */
export function lookDistance(a: Appearance, b: Appearance): number {
  return (
    Number(a.skin !== b.skin) +
    Number(a.hair.sheet !== b.hair.sheet || a.hair.row !== b.hair.row) +
    Number(a.outfit !== b.outfit)
  );
}

/**
 * Hands out looks. Each id gets the look its hash prefers; if that is too close to someone already in the office
 * (fewer than two of skin/hair/outfit differ), the hash is re-salted until it is not. A look is never changed once given.
 */
export class Wardrobe {
  private given = new Map<string, Appearance>();
  get(id: string, role = ''): Appearance {
    const hit = this.given.get(id);
    if (hit) return hit;
    let pick = appearanceFor(id, role);
    for (let salt = 1; salt < 200; salt++) {
      const clash = [...this.given.values()].some((o) => lookDistance(o, pick) < 2);
      if (!clash) break;
      pick = appearanceFor(`${id}#${salt}`, role);
    }
    this.given.set(id, pick);
    return pick;
  }
}

export interface Character {
  sheet: HTMLCanvasElement;
  /** Average colours sampled from the layers, used for hands and legs drawn by code. */
  skin: string;
  sleeve: string;
  pants: string;
}

const cache = new WeakMap<AssetPack, Map<string, Character>>();

function avg(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): string {
  const d = c.getImageData(x, y, w, h).data;
  let r = 0,
    g = 0,
    b = 0,
    n = 0;
  for (let i = 0; i < d.length; i += 4)
    if (d[i + 3]! > 200) {
      r += d[i]!;
      g += d[i + 1]!;
      b += d[i + 2]!;
      n++;
    }
  return n ? `rgb(${Math.round(r / n)},${Math.round(g / n)},${Math.round(b / n)})` : '#888';
}

function avgOutfit(img: Img): string {
  const t = document.createElement('canvas');
  t.width = 32;
  t.height = 32;
  const c = t.getContext('2d', { willReadFrequently: true })!;
  c.drawImage(img, 0, 0, 32, 32, 0, 0, 32, 32); // front, first frame
  return avg(c, 0, 0, 32, 32);
}

/** Builds (once per look) the full 24-frame sheet for one character. */
export function characterFor(pack: AssetPack, a: Appearance): Character {
  let m = cache.get(pack);
  if (!m) {
    m = new Map();
    cache.set(pack, m);
  }
  const hit = m.get(a.key);
  if (hit) return hit;
  const w = FRAME * 24;
  const sheet = document.createElement('canvas');
  sheet.width = w;
  sheet.height = FRAME;
  const c = sheet.getContext('2d', { willReadFrequently: true })!;
  c.imageSmoothingEnabled = false;
  c.drawImage(pack.body, 0, a.skin * FRAME, w, FRAME, 0, 0, w, FRAME);
  const skin = avg(c, 12 * FRAME + 10, 8, 10, 6); // back of the head, no hair yet: pure skin tone
  if (!HAS_LEGS.has(a.outfit)) {
    // Trousers: recolour only the pixels the body already has in the leg band, keeping the feet dark.
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = a.pants;
    c.fillRect(0, 24, w, 5);
    c.fillStyle = '#17171d';
    c.fillRect(0, 29, w, 3);
    c.globalCompositeOperation = 'source-over';
  }
  const outfit = pack.outfits[a.outfit];
  if (outfit) c.drawImage(outfit, 0, 0, w, FRAME, 0, 0, w, FRAME);
  const sleeve = outfit ? avgOutfit(outfit) : '#888';
  if (a.hair.sheet === 'b' && pack.hairs2) c.drawImage(pack.hairs2, 0, a.hair.row * FRAME, w, FRAME, 0, 0, w, FRAME);
  else c.drawImage(pack.hairs, 0, a.hair.row * FRAME, w, FRAME, 0, 0, w, FRAME);
  const ch: Character = { sheet, skin, sleeve, pants: a.pants };
  m.set(a.key, ch);
  return ch;
}

/** Draws rows [sy, sy+sh) of one frame with the frame's top-left at (x, y). */
export function drawFrame(
  c: CanvasRenderingContext2D,
  ch: Character,
  dir: Dir,
  frame: number,
  x: number,
  y: number,
  sy = 0,
  sh = FRAME,
): void {
  const sx = (DIR_COL[dir] + (((frame % GROUP) + GROUP) % GROUP)) * FRAME;
  c.drawImage(ch.sheet, sx, sy, FRAME, sh, Math.round(x), Math.round(y + sy), FRAME, sh);
}

/** Walking character: feet at (fx, fy) in logical pixels. */
export function drawSpriteWalker(
  c: CanvasRenderingContext2D,
  pack: AssetPack,
  a: Appearance,
  fx: number,
  fy: number,
  dir: Dir,
  frame: number,
): void {
  const ch = characterFor(pack, a);
  if (pack.shadow) c.drawImage(pack.shadow, Math.round(fx - 16), Math.round(fy - 27));
  drawFrame(c, ch, dir, frame, fx - 16, fy - 31);
}
