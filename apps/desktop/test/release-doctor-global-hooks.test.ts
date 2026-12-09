// Why `doctor: global_hooks failed` shows up at every start: realReadGlobalSettings reads <HOME>/.claude/settings.json and
// runDoctor marks global_hooks not ok as soon as that file has a non-empty `hooks` object. It is a warning about the
// user's own hooks, not a broken check. Runs against a temporary HOME only; the real ~/.claude is never touched.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { realReadGlobalSettings, runDoctor } from '../src/main/doctor.js';

describe.skipIf(process.platform === 'win32')('doctor: global_hooks reads <HOME>/.claude/settings.json', () => {
  let home = '';
  let savedHome: string | undefined;
  beforeEach(() => {
    savedHome = process.env['HOME'];
    home = mkdtempSync(join(tmpdir(), 'al-doctor-home-'));
    process.env['HOME'] = home; // os.homedir() follows HOME on Linux and macOS
  });
  afterEach(() => {
    if (savedHome === undefined) delete process.env['HOME'];
    else process.env['HOME'] = savedHome;
    rmSync(home, { recursive: true, force: true });
  });

  const globalHooks = async () =>
    (
      await runDoctor({
        exec: async () => ({ ok: true, stdout: '' }),
        hookProbe: async () => true,
        ptyProbe: async () => true,
        readGlobalSettings: realReadGlobalSettings,
      })
    ).find((c) => c.id === 'global_hooks')!;

  const writeSettings = (body: unknown) => {
    mkdirSync(join(home, '.claude'), { recursive: true });
    writeFileSync(join(home, '.claude', 'settings.json'), JSON.stringify(body));
  };

  it('no settings file: ok', async () => {
    expect(await realReadGlobalSettings()).toBeNull();
    expect((await globalHooks()).ok).toBe(true);
  });

  it('settings without hooks: ok', async () => {
    writeSettings({ theme: 'dark', env: {} });
    expect((await globalHooks()).ok).toBe(true);
  });

  it('settings with user hooks: not ok, counted by event type only', async () => {
    writeSettings({ hooks: { PreToolUse: [{ hooks: [{ type: 'command', command: 'gate.sh' }] }], SessionStart: [] } });
    const c = await globalHooks();
    expect(c.ok).toBe(false);
    expect(c.detail).toContain('2 event type(s)');
    expect(c.detail).not.toContain('gate.sh');
  });
});
