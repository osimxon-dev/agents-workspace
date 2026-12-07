// Real-claude "close and reopen" smoke for stage C. Two separate Electron runs over one isolated userData:
//   run 1 spawns 2 real workers, tells each a secret word, waits for each Stop hook, quits through app.quit();
//   run 2 must list both as `exited`, resume both with --resume, and each must still know its secret.
// Needs `claude` on PATH and logged in. Sends 4 tiny prompts (no tools). Never touches the real AgentLounge profile.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const build = spawnSync('npx', ['electron-vite', 'build'], { cwd: root, stdio: 'inherit' });
if (build.status !== 0) process.exit(build.status ?? 1);

const base = realpathSync(mkdtempSync(join(tmpdir(), 'agentlounge-reopen-')));
const dirs = ['alpha', 'beta'].map((n) => {
  const d = join(base, n);
  mkdirSync(d);
  return d;
});
const env = {
  ...process.env,
  AGENTLOUNGE_USER_DATA: join(base, 'userData'),
  AGENTLOUNGE_REOPEN_DIRS: JSON.stringify(dirs),
  AGENTLOUNGE_REOPEN_STATE: join(base, 'state.json'),
};
const lines = [];
function run(phase) {
  const r = spawnSync('npx', ['electron', '.', '--no-sandbox'], {
    cwd: root,
    env: { ...env, AGENTLOUNGE_REOPEN_SMOKE: phase },
    encoding: 'utf8',
    timeout: 240_000,
  });
  const out = `${r.stdout}${r.stderr}`.split('\n').filter((l) => l.startsWith('reopen-smoke'));
  console.log(`--- run ${phase} (exit ${r.status}) ---\n${out.join('\n')}`);
  lines.push(...out);
  return r.status === 0 && out.some((l) => l.includes(`PHASE${phase} OK`));
}
const ok = run('1') && run('2');
console.log(ok ? 'REOPEN SMOKE OK' : 'REOPEN SMOKE FAILED');
process.exit(ok ? 0 : 1);
