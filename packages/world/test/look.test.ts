import { describe, expect, it } from 'vitest';
import { LOOKS, SPRITE_KEYS, lookFor } from '../src/people.js';
import { lookOf, shirtFor } from '../src/tone.js';

describe('lookOf: the character picked in the add dialog is the one drawn', () => {
  it('uses the chosen sprite, shirt included, whatever the name or id', () => {
    for (const [i, key] of SPRITE_KEYS.entries()) {
      const look = lookOf({ id: `id-${i}`, name: 'Sara', spriteKey: key });
      expect(look).toEqual(LOOKS[i]);
    }
    expect(lookOf({ id: 'a', name: 'Ali', spriteKey: 'worker-1' }).top).toBe('blue');
    expect(lookOf({ id: 'b', name: 'Vali', spriteKey: 'worker-2' }).top).toBe('green');
  });

  it('keeps guests and unknown keys varied: body from the id, shirt from the name', () => {
    const guest = { id: '7c2e9b14-5a3d-4f60-8e21-9d0c4b7a1e90', name: 'site', spriteKey: 'guest' };
    expect(lookOf(guest)).toEqual({ ...lookFor(guest.id), top: shirtFor(guest.name) });
    expect(lookOf({ id: 'x', name: 'Nur' })).toEqual({ ...lookFor('x'), top: shirtFor('Nur') });
  });
});
