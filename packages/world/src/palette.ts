// The whole office uses these 32 colours and nothing else. One light: a window at the top left.
export const PAL = {
  ink: '#0e0e14', void2: '#1a1a24', wallLo: '#10222c', wall: '#183344', wallHi: '#2d5670',
  floorDk: '#0c161d', floor: '#1b2a35', floorHi: '#2e4656',
  rugA: '#0f3f4c', rugB: '#18697a', rugC: '#58e0cf',
  woodDk: '#5a3a1a', wood: '#94622b', woodHi: '#d29a4a',
  metal: '#7d8394', white: '#e8e6df', paper: '#cfc9b6',
  skin1: '#f0c8a0', skin2: '#c98f64', skin3: '#8d5a3a',
  hairDk: '#231a14', hairBr: '#5a3a22', hairBl: '#d9b25a',
  red: '#c4473f', orange: '#d98a3d', yellow: '#e8c95a', green: '#5e9a63', teal: '#3f8f94',
  blue: '#4d78b8', purple: '#7a5fb0', pink: '#d98aa6', sky: '#8fe3f2',
} as const;
export type Col = keyof typeof PAL;
