// Real-claude smoke for stage A: builds, opens Electron main with the real AgentManager, spawns one real
// `claude`, checks it produced terminal output, resizes, kills it, and checks agent.removed arrived.
// Needs `claude` on PATH and logged in. No model call is made (we never type a prompt).
import { spawnSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const build = spawnSync('npx', ['electron-vite', 'build'], { cwd: root, stdio: 'inherit' });
if (build.status !== 0) process.exit(build.status ?? 1);
const project = mkdtempSync(join(tmpdir(), 'agentlounge-smoke-'));
const run = spawnSync('npx', ['electron', '.', '--no-sandbox'], {
  cwd: root,
  env: { ...process.env, AGENTLOUNGE_AGENT_SMOKE: project },
  encoding: 'utf8',
  timeout: 60_000,
});
const lines = `${run.stdout}${run.stderr}`.split('\n').filter((l) => l.startsWith('agent-smoke'));
console.log(lines.join('\n'));
const has = (re) => lines.some((l) => re.test(l));
const ok =
  run.status === 0 &&
  has(/agent\.added starting/) &&
  has(/first terminal data/) &&
  has(/agent\.removed (killed|session_end)/) &&
  has(/agents left: 0/);
console.log(ok ? 'SMOKE OK' : 'SMOKE FAILED');
process.exit(ok ? 0 : 1);
