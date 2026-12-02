// The whole office uses these 32 colours and nothing else. One light: a window at the top left.
export const PAL = {
  ink: '#0e0e14', void2: '#1a1a24', wallLo: '#2a2a38', wall: '#3a3a4c', wallHi: '#4e4e64',
  floorDk: '#463427', floor: '#5f4635', floorHi: '#7a5c43',
  rugA: '#2e3f5c', rugB: '#3f5580', rugC: '#7aa0c8',
  woodDk: '#5b4028', wood: '#7a5636', woodHi: '#9a6f46',
  metal: '#7d8394', white: '#e8e6df', paper: '#cfc9b6',
  skin1: '#f0c8a0', skin2: '#c98f64', skin3: '#8d5a3a',
  hairDk: '#231a14', hairBr: '#5a3a22', hairBl: '#d9b25a',
  red: '#c4473f', orange: '#d98a3d', yellow: '#e8c95a', green: '#5e9a63', teal: '#3f8f94',
  blue: '#4d78b8', purple: '#7a5fb0', pink: '#d98aa6', sky: '#bcd6e8',
} as const;
export type Col = keyof typeof PAL;
