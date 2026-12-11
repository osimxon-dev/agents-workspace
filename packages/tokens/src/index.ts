/**
 * TeamHouse design tokens. This file is the single source of truth;
 * `tokens.css` is generated from it (`node scripts/build-css.mjs`).
 */

export const light = {
  bg: '#f5f5f5',
  surface: '#ffffff',
  surface2: '#ececec',
  text: '#171717',
  textMuted: '#4a4a4a',
  border: '#d4d4d4',
  borderStrong: '#757575',
  // Amber, dark enough for text on white (AA). The dark theme uses the bright #e8b454.
  accent: '#8a5a00',
  onAccent: '#ffffff',
  accentSoft: '#fbeccb',
  danger: '#a8231c',
  onDanger: '#ffffff',
  dangerSoft: '#fbe9e7',
  warning: '#704600',
  warningSoft: '#fff0cc',
  success: '#262626',
  successSoft: '#ededed',
  info: '#404040',
  infoSoft: '#ededed',
  focus: '#000000',
  // Bot status. Always paired with a text label, never colour alone.
  statusIdle: '#555555',
  statusThinking: '#404040',
  statusTalking: '#87365a',
  statusWorking: '#171717',
  statusReviewing: '#704600',
  statusBlocked: '#a8231c',
  // The AI tool a worker runs: the square on its badge, always next to the tool's name, never colour alone.
  // Codex is neutral (black here, white in the dark theme).
  providerClaude: '#b04a26',
  providerCodex: '#171717',
  providerGemini: '#1f5fcc',
  providerAgy: '#12784f',
  // World placeholder colours; final art belongs to packages/assets.
  worldFloor: '#d9cfb8',
  worldWall: '#9a9a9a',
  worldDesk: '#8a6a48',
  // Office rooms: work room is cool steel, kitchen warm cream, lounge plum.
  worldWork: '#bcc9d2',
  worldKitchen: '#e3cfa8',
  worldLounge: '#cdbfdc',
} as const;

export type ColorToken = keyof typeof light;

export const dark: Record<ColorToken, string> = {
  bg: '#15110d',
  surface: '#1c1711',
  surface2: '#271f16',
  text: '#f5ede0',
  textMuted: '#c2b6a3',
  border: '#3b3125',
  borderStrong: '#8a7b66',
  accent: '#e8b454',
  onAccent: '#000000',
  accentSoft: '#2f2412',
  danger: '#ff9a91',
  onDanger: '#2b0503',
  dangerSoft: '#3a1d19',
  warning: '#e8b454',
  warningSoft: '#33270d',
  success: '#e6dccb',
  successSoft: '#211c15',
  info: '#d6cab6',
  infoSoft: '#211c15',
  focus: '#ffffff',
  statusIdle: '#9fb6c8',
  statusThinking: '#d6cab6',
  statusTalking: '#f0a9c6',
  statusWorking: '#f5d28a',
  statusReviewing: '#e8b454',
  statusBlocked: '#ff9a91',
  providerClaude: '#e0896a',
  providerCodex: '#f5f5f5',
  providerGemini: '#7aa7ff',
  providerAgy: '#6fd3a6',
  worldFloor: '#3a352a',
  worldWall: '#1f1f1f',
  worldDesk: '#5d4730',
  worldWork: '#1b2a35',
  worldKitchen: '#3a332a',
  worldLounge: '#3a2d48',
};

export const font = {
  ui: 'system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", sans-serif',
  mono: 'ui-monospace, "JetBrains Mono", "Cascadia Mono", Consolas, monospace',
  /** Only for short labels inside the pixel world. Never for chat or long text. */
  worldPixel: '"TeamHouse Pixel", ui-monospace, monospace',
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
