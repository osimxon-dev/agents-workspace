// Terminal colours: the xterm theme built from the design tokens.
/**
 * xterm theme from the design tokens. The 16 ANSI colours are what programs get for "red", "bright blue" and so on
 * (Claude's `*-ansi` themes, git, test runners). Where a token exists it is used; green, blue and cyan have no token yet,
 * so they are fixed values chosen to read on the dark background. 256-colour and 24-bit colours (Claude's default
 * themes, including its orange) do not go through this table.
 * xterm's DOM renderer applies every colour (and its font, cursor and selection rules) through inline styles, so the
 * page CSP allows `style-src 'unsafe-inline'` (docs/reports/terminal-csp.md). Without it none of these colours shows.
 */
export function terminalTheme(token: (name: string) => string): Record<string, string> {
  const v = (name: string, fallback: string): string => token(name).trim() || fallback;
  const text = v('--color-text', '#f2f2f2');
  return {
    background: v('--color-bg', '#000000'),
    foreground: text,
    cursor: text,
    cursorAccent: v('--color-bg', '#000000'),
    selectionBackground: v('--color-border-strong', '#767676'),
    black: v('--color-border', '#2a2a2a'),
    brightBlack: v('--color-border-strong', '#767676'),
    red: v('--color-danger', '#ff9a91'),
    brightRed: '#ffbdb7',
    green: '#8fd694',
    brightGreen: '#b6e8b9',
    yellow: v('--color-warning', '#e8b454'),
    brightYellow: '#f4cf86',
    blue: '#8fb4ff',
    brightBlue: '#b7cfff',
    magenta: v('--color-status-talking', '#f0a9c6'),
    brightMagenta: '#f7c8dc',
    cyan: '#7fd3d3',
    brightCyan: '#aee6e6',
    white: v('--color-text-muted', '#b0b0b0'),
    brightWhite: text,
  };
}
