// Every worker gets their own shirt colour, taken from the name so it never changes between runs.
import type { Col } from './palette.js';
import { hash, lookFor, SPRITE_KEYS, type Look } from './people.js';

export const SHIRTS: readonly Col[] = [
  'blue',
  'green',
  'orange',
  'purple',
  'pink',
  'teal',
  'red',
  'yellow',
  'sky',
  'white',
  'paper',
  'metal',
];

export function shirtFor(name: string): Col {
  return SHIRTS[hash(name.trim().toLowerCase()) % SHIRTS.length]!;
}

/**
 * A worker's look in the office: the character picked in the add dialog (`spriteKey`), shirt included, so
 * "Blue" really is blue. Guests and records without a known key keep a body from the id and a shirt from the
 * name, so they still differ from each other.
 */
export function lookOf(a: { id: string; name: string; spriteKey?: string }): Look {
  const key = a.spriteKey ?? '';
  if ((SPRITE_KEYS as readonly string[]).includes(key)) return lookFor(key);
  return { ...lookFor(a.id), top: shirtFor(a.name) };
}
