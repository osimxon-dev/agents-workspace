// Every worker gets their own shirt colour, taken from the name so it never changes between runs.
import type { Col } from './palette.js';
import { hash } from './people.js';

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
