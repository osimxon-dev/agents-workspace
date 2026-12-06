import { describe, expect, it } from 'vitest';
import { PAL } from '../src/palette.js';

describe('PAL palette', () => {
  it('contains exactly 32 distinct hex colours', () => {
    const entries = Object.entries(PAL);
    expect(entries).toHaveLength(32);
    const values = entries.map(([, v]) => v);
    expect(new Set(values).size).toBe(32);
  });

  it('formats every palette colour as lowercase 6-digit hex', () => {
    for (const [name, hex] of Object.entries(PAL)) {
      expect(hex, name).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it('provides expected semantic groups (ink, skins, hair, accents)', () => {
    expect(PAL.ink).toBe('#0e0e14');
    expect([PAL.skin1, PAL.skin2, PAL.skin3]).toHaveLength(3);
    expect([PAL.hairDk, PAL.hairBr, PAL.hairBl]).toHaveLength(3);
    expect(PAL.white).not.toBe(PAL.paper);
  });
});
