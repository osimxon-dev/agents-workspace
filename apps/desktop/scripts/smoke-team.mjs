// Real-claude team smoke (G8): coordinator + one worker run a two-task plan end to end; costs a few prompts, run once.
// Needs `claude` on PATH and logged in.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const build = spawnSync('npx', ['electron-vite', 'build'], { cwd: root, stdio: 'ignore' });
if (build.status !== 0) {
  console.log('build failed');
  process.exit(1);
}
const base = realpathSync(mkdtempSync(join(tmpdir(), 'agentlounge-team-')));
const dir = join(base, 'proj');
mkdirSync(dir);
const r = spawnSync('npx', ['electron', '.', '--no-sandbox'], {
  cwd: root,
  encoding: 'utf8',
  timeout: 900_000,
  env: {
    ...process.env,
    AGENTLOUNGE_USER_DATA: join(base, 'userData'),
    AGENTLOUNGE_REOPEN_DIRS: JSON.stringify([dir]),
    AGENTLOUNGE_TEAM_SMOKE: '1',
  },
});
const out = `${r.stdout}${r.stderr}`.split('\n').filter((l) => l.startsWith('reopen-smoke'));
console.log(out.join('\n'));
const ok = r.status === 0 && out.some((l) => l.includes('TEAM OK'));
console.log(ok ? 'TEAM SMOKE OK' : 'CHAT SMOKE FAILED');
process.exit(ok ? 0 : 1);
