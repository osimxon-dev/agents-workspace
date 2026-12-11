import { SPRITE_KEYS } from '@teamhouse/world';
import { describe, expect, it } from 'vitest';
import { freeSprite } from '../src/renderer/dialogs/addDialog';

describe('add dialog: the character it starts on', () => {
  it('starts on the first worker look when nobody is running', () => {
    expect(freeSprite([])).toBe('worker-1');
  });

  it('skips looks other workers already wear, lead last', () => {
    expect(freeSprite(['worker-1', 'worker-2'])).toBe('worker-3');
    expect(freeSprite(['worker-1', 'guest'])).toBe('worker-2');
    expect(freeSprite(SPRITE_KEYS.slice(1))).toBe('lead');
  });

  it('repeats in order once every look is taken', () => {
    expect(freeSprite([...SPRITE_KEYS])).toBe('worker-1');
    expect(freeSprite([...SPRITE_KEYS, 'worker-1'])).toBe('worker-2');
  });
});
