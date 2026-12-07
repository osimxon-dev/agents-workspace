// Quick fixes T1-T5 (docs/reports/quickfix.md): permission mode, "Choose folder", errors in the user's language,
// terminal colours, "Open log".
import { mkdtemp, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { agentCommands, agentErrorReason, type AgentErrorInfo } from '@agentlounge/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { registerAgentIpc, type IpcOptions } from '../src/main/agents/ipc.js';
import { AgentManager } from '../src/main/agents/manager.js';
import { cleanEnv } from '../src/main/agents/env.js';
import { SqliteStore } from '../src/main/store.js';
import { pickFolder } from '../src/renderer/dialogs/addDialog';
import { getBridge } from '../src/renderer/ipc/bridge';
import { errorText } from '../src/renderer/ipc/errors';
import { DICTS, LOCALES, setLocale, t } from '../src/renderer/i18n';
import { terminalTheme } from '../src/renderer/terminal/theme';
import { fakeSpawner } from './fakes.js';

const own = { senderFrame: { url: 'file:///app/index.html' } };
type Res = { ok: boolean; data?: unknown; error?: AgentErrorInfo };
const cleanups: (() => Promise<void> | void)[] = [];
afterEach(async () => {
  for (const c of cleanups.splice(0).reverse()) await c();
  setLocale('uz');
});

async function setup(
  opts: { store?: boolean; dbFile?: string; maxWorkers?: number; ipc?: Partial<IpcOptions>; transcript?: boolean } = {},
) {
  const root = await mkdtemp(join(tmpdir(), 'agentlounge-qf-'));
  const proj = join(root, 'proj');
  await mkdir(proj);
  const store = opts.store === false ? undefined : new SqliteStore(opts.dbFile ?? join(root, 'agentlounge.db'));
  const sp = fakeSpawner();
  const manager = new AgentManager({
    dataDir: join(root, 'sessions'),
    spawnPty: sp.spawn,
    emit: () => {},
    env: { PATH: '/bin' },
    ...(store ? { store } : {}),
    ...(opts.maxWorkers ? { maxWorkers: opts.maxWorkers } : {}),
    transcriptExists: async () => opts.transcript ?? true,
  });
  await manager.start();
  const handlers = new Map<string, (e: unknown, i: unknown) => Promise<Res>>();
  registerAgentIpc(
    {
      handle: (c, l) => {
        handlers.set(c, l as never);
      },
    },
    manager,
    { ...(store ? { store } : {}), ...opts.ipc },
  );
  const call = (c: string, i: unknown = {}): Promise<Res> => handlers.get(`agentlounge:${c}`)!(own, i);
  cleanups.push(async () => {
    await manager.dispose();
    store?.close();
  });
  return { root, proj, store, sp, manager, call };
}
const modeOf = (args: string[]): string | undefined => args[args.indexOf('--permission-mode') + 1];

describe('T1: workers start in the `default` permission mode', () => {
  it('spawn passes --permission-mode default exactly once, before the settings file (no store)', async () => {
    const s = await setup({ store: false });
    await s.manager.spawn({ projectPath: s.proj });
    const args = s.sp.ptys[0]!.args;
    expect(args.filter((a) => a === '--permission-mode')).toHaveLength(1);
    expect(modeOf(args)).toBe('default');
    expect(args.indexOf('--permission-mode')).toBeLessThan(args.indexOf('--settings'));
    expect(args.join(' ')).not.toMatch(/dangerously|skip-permissions|bypass/i);
  });
  it('the setting is saved, defaults to `default`, and spawn and resume both use it', async () => {
    const s = await setup();
    expect(((await s.call('settings.get')).data as { permissionMode: string }).permissionMode).toBe('default');
    expect((await s.call('settings.set', { permissionMode: 'plan' })).ok).toBe(true);
    const w = await s.manager.spawn({ projectPath: s.proj });
    expect(modeOf(s.sp.ptys[0]!.args)).toBe('plan');
    // the app closes with the worker alive (it stays saved), the setting changes, the next run resumes it
    s.store!.setSettings({ permissionMode: 'acceptEdits' });
    await s.manager.dispose();
    const m2 = new AgentManager({
      dataDir: join(s.root, 'sessions2'),
      spawnPty: s.sp.spawn,
      emit: () => {},
      store: s.store!,
      env: { PATH: '/bin' },
      transcriptExists: async () => true,
    });
    await m2.start();
    cleanups.push(() => m2.dispose());
    await m2.resume(w.id);
    const last = s.sp.ptys[s.sp.ptys.length - 1]!.args;
    expect(last.slice(0, 2)).toEqual(['--resume', w.id]);
    expect(modeOf(last)).toBe('acceptEdits');
  });
  it('modes without prompts are refused (validation) and nothing is saved', async () => {
    const s = await setup();
    for (const bad of ['bypassPermissions', 'auto', 'dontAsk', 'manual', '']) {
      const r = await s.call('settings.set', { permissionMode: bad });
      expect(r.ok, bad).toBe(false);
      expect(r.error?.code).toBe('validation');
    }
    expect(((await s.call('settings.get')).data as { permissionMode: string }).permissionMode).toBe('default');
    expect(() => s.store!.setSettings({ permissionMode: 'bypassPermissions' as never })).toThrow();
  });
  it('a looser mode written into the database by hand falls back to `default`', async () => {
    const root = await mkdtemp(join(tmpdir(), 'agentlounge-qf-db-'));
    const file = join(root, 'agentlounge.db');
    new SqliteStore(file).close(); // creates the tables
    const raw = new DatabaseSync(file);
    raw.prepare("INSERT INTO settings (key, value) VALUES ('permissionMode', 'bypassPermissions')").run();
    raw.close();
    const s = await setup({ dbFile: file });
    expect(s.store!.getSettings().permissionMode).toBe('default');
    await s.manager.spawn({ projectPath: s.proj });
    expect(modeOf(s.sp.ptys[0]!.args)).toBe('default');
  });
});

describe('T2: "Choose folder" in the add dialog', () => {
  const fake = (result: Res) => ({ invoke: (async () => result) as never });
  it('a chosen folder replaces the field', async () => {
    expect(await pickFolder(fake({ ok: true, data: '/home/u/proj' }), '/old')).toEqual({ value: '/home/u/proj' });
  });
  it('cancel (null) leaves the field as it was, also when it is empty', async () => {
    expect(await pickFolder(fake({ ok: true, data: null }), '/typed/by/hand')).toEqual({ value: '/typed/by/hand' });
    expect(await pickFolder(fake({ ok: true, data: null }), '')).toEqual({ value: '' });
  });
  it('a failure leaves the field and returns a sentence in the current language', async () => {
    setLocale('en');
    const r = await pickFolder(
      fake({ ok: false, error: { code: 'internal', message: 'folder dialog is not available' } }),
      '/keep',
    );
    expect(r.value).toBe('/keep');
    expect(r.error).toBe('Internal error: folder dialog is not available. Details: “Check” → “Open log”.');
  });
  it('sends projects.pick with an empty object (strict schema) and the demo bridge answers it', async () => {
    let seen: unknown[] = [];
    await pickFolder(
      {
        invoke: (async (...a: unknown[]) => {
          seen = a;
          return { ok: true, data: null };
        }) as never,
      },
      '',
    );
    expect(seen).toEqual(['projects.pick', {}]);
    expect(agentCommands['projects.pick'].input.safeParse(seen[1]).success).toBe(true);
    expect(await getBridge().invoke('projects.pick', {})).toEqual({ ok: true, data: '/home/demo/agentlounge-project' });
  });
  it('the button is labelled in every language, and the folder error names it', () => {
    for (const l of LOCALES) {
      setLocale(l);
      expect(t('add.pick')).not.toBe('add.pick');
      expect(errorText({ code: 'not_found', message: 'x', reason: 'folder_not_found', detail: '/p' })).toContain(
        t('add.pick'),
      );
    }
  });
});

describe('T3: errors say what happened and what to do, in the user language', () => {
  it('a missing folder comes back as not_found + folder_not_found + the full absolute path', async () => {
    const s = await setup();
    const missing = join(s.root, 'deep', 'nope');
    const r = await s.call('agent.spawn', { projectPath: missing });
    expect(r).toMatchObject({ ok: false, error: { code: 'not_found', reason: 'folder_not_found', detail: missing } });
    // a relative path is shown as the absolute path that was actually tried
    const rel = relative(process.cwd(), missing);
    expect((await s.call('agent.spawn', { projectPath: rel })).error?.detail).toBe(missing);
    // the log-safe message still names only the folder
    expect(r.error?.message).toBe('project folder not found: nope');
    expect((await s.call('projects.add', { path: missing })).error).toMatchObject({
      reason: 'folder_not_found',
      detail: missing,
    });
  });
  it('shows the full path and the next step in uz, en and ru', () => {
    const e: AgentErrorInfo = {
      code: 'not_found',
      message: 'project folder not found: nope',
      reason: 'folder_not_found',
      detail: '/home/u/Desktop/nope',
    };
    const want = {
      uz: 'Papka topilmadi: /home/u/Desktop/nope. «Papka tanlash» tugmasini bosing yoki yoʻlni tekshiring.',
      en: 'Folder not found: /home/u/Desktop/nope. Press “Choose folder” or check the path.',
      ru: 'Папка не найдена: /home/u/Desktop/nope. Нажмите «Выбрать папку» или проверьте путь.',
    };
    for (const l of LOCALES) {
      setLocale(l);
      expect(errorText(e)).toBe(want[l]);
    }
  });
  it('other reasons and codes are translated too', async () => {
    const s = await setup({ maxWorkers: 1 });
    await s.manager.spawn({ projectPath: s.proj });
    const full = await s.call('agent.spawn', { projectPath: s.proj });
    expect(full.error).toMatchObject({ code: 'conflict', reason: 'too_many_workers', detail: '1' });
    setLocale('uz');
    expect(errorText(full.error!)).toBe(
      'Bir vaqtda koʻpi bilan 1 ta ishchi ishlay oladi (xotira yetmaydi). Avval bittasini toʻxtating.',
    );
    const unsafe = await s.call('settings.set', { skipPermissions: true });
    expect(unsafe.error).toMatchObject({ code: 'validation', reason: 'unsafe_permissions' });
    const gone = await s.call('permission.answer', { requestId: 'r1', allow: true });
    expect(gone.error).toMatchObject({ code: 'not_found', reason: 'permission_closed' });
    setLocale('ru');
    expect(errorText(gone.error!)).toBe(
      'Этот запрос больше не ждёт ответа: на него ответили, время вышло или агент остановлен.',
    );
    // no reason: generic text per code, with main's message as the technical part
    setLocale('en');
    expect(errorText({ code: 'conflict', message: 'busy' })).toBe('Cannot do this right now: busy');
    expect(errorText({ code: 'budget_exceeded', message: 'x' })).toBe('Error: x');
    // a reason whose text needs a detail that did not come: fall back to the code, never show "{detail}"
    expect(errorText({ code: 'not_found', message: 'project folder not found: a', reason: 'folder_not_found' })).toBe(
      'Not found: project folder not found: a',
    );
  });
  it('a claude that cannot start says so with the system error', async () => {
    const root = await mkdtemp(join(tmpdir(), 'agentlounge-qf-bad-'));
    const bad = new AgentManager({
      dataDir: join(root, 's'),
      spawnPty: () => {
        throw new Error('spawn claude ENOENT');
      },
      emit: () => {},
    });
    await bad.start();
    cleanups.push(() => bad.dispose());
    await expect(bad.spawn({ projectPath: root })).rejects.toMatchObject({
      code: 'internal',
      reason: 'claude_not_started',
      detail: 'spawn claude ENOENT',
    });
  });
  it('errors without a reason keep the old shape (no reason/detail keys)', async () => {
    const s = await setup();
    const noPick = await s.call('projects.pick');
    expect(noPick.error && Object.keys(noPick.error).sort()).toEqual(['code', 'message']);
  });
  it('every reason has a text in every language', () => {
    for (const reason of agentErrorReason.options)
      for (const l of LOCALES) expect(DICTS[l][`err.${reason}`], `${l}:${reason}`).toBeTruthy();
    for (const code of ['validation', 'not_found', 'conflict', 'permission_denied', 'internal', 'other'])
      for (const l of LOCALES) expect(DICTS[l][`err.code.${code}`]).toBeTruthy();
  });
});

describe('T4: terminal colours', () => {
  it('workers get COLORTERM=truecolor next to TERM', () => {
    expect(cleanEnv({ PATH: '/bin' })).toEqual({ PATH: '/bin', TERM: 'xterm-256color', COLORTERM: 'truecolor' });
    expect(cleanEnv({ COLORTERM: '' })['COLORTERM']).toBe('truecolor');
  });
  it('the xterm theme has all 16 ANSI colours, from tokens where they exist', () => {
    const tokens: Record<string, string> = {
      '--color-bg': '#000000',
      '--color-text': '#f2f2f2',
      '--color-danger': ' #ff9a91 ',
      '--color-warning': '#e8b454',
    };
    const theme = terminalTheme((n) => tokens[n] ?? '');
    const ansi = ['black', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white'];
    for (const k of [...ansi, ...ansi.map((a) => `bright${a[0]!.toUpperCase()}${a.slice(1)}`)])
      expect(theme[k], k).toMatch(/^#[0-9a-f]{6}$/i);
    expect(theme['red']).toBe('#ff9a91');
    expect(theme['yellow']).toBe('#e8b454');
    expect(theme['brightWhite']).toBe('#f2f2f2');
    expect(theme['background']).toBe('#000000');
    // without tokens (no stylesheet) it still has every colour
    expect(Object.keys(terminalTheme(() => '')).length).toBe(Object.keys(theme).length);
  });
});

describe('T5: open the error log', () => {
  it('logs.open is a contract command (the preload whitelist comes from it) and calls the main-side opener', async () => {
    expect('logs.open' in agentCommands).toBe(true);
    let opened = 0;
    const s = await setup({
      ipc: {
        openLogs: () => {
          opened += 1;
        },
      },
    });
    expect(await s.call('logs.open')).toEqual({ ok: true, data: {} });
    expect(opened).toBe(1);
    expect((await s.call('logs.open', { path: '/etc/passwd' })).error?.code).toBe('validation');
  });
  it('fails cleanly when the opener is missing or throws', async () => {
    const a = await setup();
    expect((await a.call('logs.open')).error?.code).toBe('internal');
    const b = await setup({
      ipc: {
        openLogs: () => {
          throw new Error('no file manager');
        },
      },
    });
    expect((await b.call('logs.open')).error).toEqual({ code: 'internal', message: 'no file manager' });
  });
});
