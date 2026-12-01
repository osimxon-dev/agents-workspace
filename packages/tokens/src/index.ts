/**
 * Olam design tokens. This file is the single source of truth;
 * `tokens.css` is generated from it (`node scripts/build-css.mjs`).
 */

export const light = {
  bg: '#f3f6f5',
  surface: '#ffffff',
  surface2: '#e9eeec',
  text: '#16201d',
  textMuted: '#47544f',
  border: '#cdd6d2',
  borderStrong: '#6b7a74',
  accent: '#0b6455',
  onAccent: '#ffffff',
  accentSoft: '#ddefe9',
  danger: '#a8231c',
  onDanger: '#ffffff',
  dangerSoft: '#fbe9e7',
  warning: '#704600',
  warningSoft: '#fff0cc',
  success: '#1c6327',
  successSoft: '#e2f1e3',
  info: '#1d5480',
  infoSoft: '#e2eef8',
  focus: '#1457c9',
  // Bot status. Always paired with a text label, never colour alone.
  statusIdle: '#4f5b57',
  statusThinking: '#1d5480',
  statusTalking: '#87365a',
  statusWorking: '#0b6455',
  statusReviewing: '#704600',
  statusBlocked: '#a8231c',
  // World placeholder colours; final art belongs to packages/assets.
  worldFloor: '#d9cfb8',
  worldWall: '#8fa39b',
  worldDesk: '#8a6a48',
} as const;

export type ColorToken = keyof typeof light;

export const dark: Record<ColorToken, string> = {
  bg: '#0e1412',
  surface: '#161e1b',
  surface2: '#202a27',
  text: '#e8efec',
  textMuted: '#aebcb6',
  border: '#2d3a36',
  borderStrong: '#72867f',
  accent: '#5cc9ae',
  onAccent: '#05201a',
  accentSoft: '#12332b',
  danger: '#ff9a91',
  onDanger: '#2b0503',
  dangerSoft: '#3a1a17',
  warning: '#e8b454',
  warningSoft: '#33270d',
  success: '#86cb89',
  successSoft: '#162f19',
  info: '#93c5f1',
  infoSoft: '#13283a',
  focus: '#a8c8ff',
  statusIdle: '#aebcb6',
  statusThinking: '#93c5f1',
  statusTalking: '#f0a9c6',
  statusWorking: '#5cc9ae',
  statusReviewing: '#e8b454',
  statusBlocked: '#ff9a91',
  worldFloor: '#3a352a',
  worldWall: '#25332e',
  worldDesk: '#5d4730',
};

export const font = {
  ui: 'system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", sans-serif',
  mono: 'ui-monospace, "JetBrains Mono", "Cascadia Mono", Consolas, monospace',
  /** Only for short labels inside the pixel world. Never for chat or long text. */
  worldPixel: '"Olam Pixel", ui-monospace, monospace',
} as const;

export const fontSize = {
  xs: '0.75rem',
  sm: '0.875rem',
  md: '1rem',
  lg: '1.25rem',
  xl: '1.625rem',
  xxl: '2.25rem',
} as const;

export const lineHeight = { tight: '1.25', body: '1.5' } as const;

export const space = {
  '1': '0.25rem',
  '2': '0.5rem',
  '3': '0.75rem',
  '4': '1rem',
  '5': '1.5rem',
  '6': '2rem',
  '7': '3rem',
} as const;

export const radius = { sm: '4px', md: '8px', lg: '12px', pill: '999px' } as const;

/** `target` is the minimum pointer target. */
export const size = { target: '44px', focusWidth: '3px' } as const;

export const motion = {
  durationFast: '120ms',
  durationBase: '200ms',
  durationSlow: '320ms',
  easeOut: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
  easeIn: 'cubic-bezier(0.4, 0, 1, 1)',
} as const;

export const breakpoint = { mobile: 760, wide: 1180 } as const;

export const botStatusColor = {
  idle: 'statusIdle',
  thinking: 'statusThinking',
  talking: 'statusTalking',
  working: 'statusWorking',
  reviewing: 'statusReviewing',
  blocked: 'statusBlocked',
} as const satisfies Record<string, ColorToken>;

/** Keyed by Message.kind from docs/CONTRACT.md section 4. */
export const messageKindColor = {
  chat: 'text',
  command: 'accent',
  plan: 'info',
  claim: 'success',
  result: 'accent',
  review: 'warning',
  voice_transcript: 'textMuted',
  system: 'textMuted',
} as const satisfies Record<string, ColorToken>;

/** `accentSoft` -> `accent-soft`, `surface2` -> `surface-2`. */
export function kebab(name: string): string {
  return name.replace(/[A-Z]|\d+/g, (m) => `-${m.toLowerCase()}`).replace(/^-/, '');
}

/** `cssVar('accentSoft')` -> `var(--color-accent-soft)`. */
export function cssVar(token: ColorToken): string {
  return `var(--color-${kebab(token)})`;
}
