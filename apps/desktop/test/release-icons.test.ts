// The app icon comes from scripts/make-icons.mjs. The committed PNGs must be exactly what the script makes today,
// every size electron-builder needs must be there, and the 512 px icon is the 32x32 grid at 16 px per cell.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
// @ts-expect-error plain .mjs build script without type declarations
import { ART, GRID, PALETTE, SIZES, buildIcons } from '../scripts/make-icons.mjs';

const ICONS = join(__dirname, '..', 'resources', 'icons');
/** Header plus the inflated IDAT of one of our PNGs (single IDAT chunk). */
const pixels = (png: Buffer) =>
  Buffer.concat([png.subarray(0, 33), inflateSync(png.subarray(41, 41 + png.readUInt32BE(33)))]);

describe('app icon', () => {
  it('has every size and the committed files match a fresh run byte for byte', () => {
    expect(SIZES).toEqual([16, 32, 48, 64, 128, 256, 512]);
    const built = buildIcons() as { name: string; png: Buffer }[];
    const again = buildIcons() as { name: string; png: Buffer }[];
    for (const [i, { name, png }] of built.entries()) {
      expect(png.equals(again[i]!.png), name).toBe(true);
      // Pixels, not compressed bytes: another zlib build may compress the same pixels differently.
      expect(
        pixels(png).equals(pixels(readFileSync(join(ICONS, name)))),
        `${name} is stale: run pnpm --filter @agentlounge/desktop icons`,
      ).toBe(true);
    }
  });

  it('512x512 is the grid scaled by 16 with no smoothing', () => {
    const png = readFileSync(join(ICONS, '512x512.png'));
    expect(png.readUInt32BE(16)).toBe(512);
    expect(png.readUInt32BE(20)).toBe(512);
    const raw = pixels(png).subarray(33);
    const stride = 512 * 4 + 1;
    for (let y = 0; y < 512; y += 7)
      for (let x = 0; x < 512; x += 5) {
        const want = (PALETTE as Record<string, number[]>)[
          (ART as string[])[Math.floor(y / 16)]![Math.floor(x / 16)]!
        ]!;
        const at = y * stride + 1 + x * 4;
        expect([...raw.subarray(at, at + 4)]).toEqual(want);
      }
    expect(GRID).toBe(32);
  });
});
