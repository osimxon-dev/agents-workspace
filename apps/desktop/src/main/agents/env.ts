// Environment for a worker `claude`. Spike finding: CLAUDE_CODE_CHILD_SESSION inherited from a parent
// Claude Code session turns transcript saving off, so every CLAUDE_CODE_* marker is dropped.
const DROP = /^(CLAUDE_CODE_|CLAUDECODE$|AI_AGENT$)/;

export function cleanEnv(source: NodeJS.ProcessEnv): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(source)) {
    if (value === undefined || DROP.test(key)) continue;
    out[key] = value;
  }
  out['TERM'] = 'xterm-256color';
  return out;
}
