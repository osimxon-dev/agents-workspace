// The pictures of the empty states, as letter grids for pixelArt(). Every row of one picture has the same length.
import type { Palette } from './pixelArt';

export const ART_PALETTE: Palette = {
  a: 'var(--color-accent)',
  b: 'var(--color-border-strong)',
  s: 'var(--color-surface-2)',
  m: 'var(--color-text-muted)',
  p: '#f0a9c6',
  k: '#1b1b1b',
};

export const ARTS = {
  // An empty desk with a dark monitor and a little plant: nobody is here yet.
  office: [
    '..bbbbbbbbbb....',
    '..bssssssssb..p.',
    '..bssaassssb.ppp',
    '..bssssssssb..m.',
    '..bbbbbbbbbb..m.',
    '......bb......m.',
    '....bbbbbb......',
    'mmmmmmmmmmmmmmmm',
    '.m............m.',
    '.m............m.',
  ],
  // A speech bubble with three waiting dots.
  chat: [
    '..bbbbbbbbbbbb..',
    '.bssssssssssssb.',
    '.bssaassaassaasb',
    '.bssaassaassaasb',
    '.bssssssssssssb.',
    '..bbbbbbbbbbbb..',
    '....bb..........',
    '...b............',
  ],
  // A sleepy cat curled up: the history has nothing in it yet.
  history: [
    '................',
    '..a.a...........',
    '..aaa...........',
    '.akaka..........',
    '.aaaaaaaaaaa....',
    'aaaaaaaaaaaaaa..',
    'aaaaaaaaaaaaaaaa',
    '.mmmmmmmmmmmmmm.',
  ],
} as const satisfies Record<string, readonly string[]>;

export type ArtName = keyof typeof ARTS;
