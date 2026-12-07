// Terminal sessions shown as guests: the scan of ~/.claude/projects (here a temp folder), the duplicate filter, that no
// transcript content ever leaves main, broken transcripts, and the 10 s refresh. The real ~/.claude is never touched.
import { chmodSync, mkdirSync, utimesSync, writeFileSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { agentEvent, guestSession, type AgentEvent, type GuestSession } from '@agentlounge/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PEEK_BYTES, claudeProjectsDir, cwdFromLines, scanExternalSessions } from '../src/main/external/scan.js';
import { ExternalSessions } from '../src/main/external/watch.js';
import { AgentStore } from '../src/renderer/state/store';
import { agoText, clockText } from '../src/renderer/agents/guests';
import { setLocale } from '../src/renderer/i18n';
import { cleanups, runCleanups, setup } from './harness.js';

const NOW = Date.parse('2026-12-07T12:00:00.000Z');
const MIN = 60_000;
const SECRET = 'SECRET-7f3a-do-not-leak';
const uuid = (n: number): string => `7c2e9b14-5a3d-4f60-8e21-${String(n).padStart(12, '0')}`;
const none = (): boolean => false;

let root = '';
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'agentlounge-guests-'));
});
afterEach(async () => {
  vi.useRealTimers();
  await runCleanups();
  await rm(root, { recursive: true, force: true });
});

/** A transcript like Claude writes it: one JSON object per line, the conversation in `message`, the folder in `cwd`. */
function transcript(folder: string, id: string, ageMs: number, lines: unknown[] | string): string {
  const dir = join(root, folder);
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${id}.jsonl`);
  writeFileSync(file, typeof lines === 'string' ? lines : lines.map((l) => JSON.stringify(l)).join('\n') + '\n');
  const t = (NOW - ageMs) / 1000;
  utimesSync(file, t, t);
  return file;
}
const chat = (cwd: string): unknown[] => [
  { type: 'summary', summary: `Title made from the chat ${SECRET}`, leafUuid: 'x' },
  { type: 'user', cwd, sessionId: 'x', message: { role: 'user', content: `please fix ${SECRET}` } },
  { type: 'assistant', cwd, message: { content: [{ type: 'tool_result', content: `file text ${SECRET}` }] } },
];

describe('scanExternalSessions', () => {
  it('keeps sessions written in the last 10 minutes and leaves older ones out', async () => {
    transcript('-home-demo-site', uuid(1), 1 * MIN, chat('/home/demo/site'));
    transcript('-home-demo-api', uuid(2), 9 * MIN, chat('/home/demo/api'));
    transcript('-home-demo-old', uuid(3), 11 * MIN, chat('/home/demo/old'));
    const guests = await scanExternalSessions({ root, now: NOW, isOwn: none });
    expect(guests).toEqual([
      { id: uuid(1), name: 'site', projectPath: '/home/demo/site', lastActiveAt: new Date(NOW - MIN).toISOString() },
      { id: uuid(2), name: 'api', projectPath: '/home/demo/api', lastActiveAt: new Date(NOW - 9 * MIN).toISOString() },
    ]);
    // N is a parameter; newest first; `max` caps the list.
    const wide = await scanExternalSessions({ root, now: NOW, isOwn: none, activeMs: 15 * MIN });
    expect(wide.map((g) => g.name)).toEqual(['site', 'api', 'old']);
    expect((await scanExternalSessions({ root, now: NOW, isOwn: none, max: 1 })).map((g) => g.name)).toEqual(['site']);
  });

  it('a missing projects folder means no guests (Claude never ran)', async () => {
    expect(await scanExternalSessions({ root: join(root, 'nope'), now: NOW, isOwn: none })).toEqual([]);
  });

  it('leaves out every session AgentLounge started: live, saved and ended', async () => {
    const t = await setup();
    const live = (await t.call('agent.spawn', { projectPath: t.proj })).data as { id: string };
    const ended = uuid(8);
    t.store.saveSession({
      id: ended,
      name: 'Old worker',
      role: 'worker',
      projectPath: t.proj,
      spriteKey: 'worker-1',
      status: 'idle',
      isCoordinator: false,
      startedAt: new Date(NOW).toISOString(),
    });
    t.store.deactivate(ended, 'killed');
    expect(t.store.activeSessions().some((s) => s.id === ended)).toBe(false); // not in list(), still owned
    transcript('-proj', live.id, MIN, chat(t.proj));
    transcript('-proj', ended, MIN, chat(t.proj));
    transcript('-proj', uuid(9), MIN, chat(t.proj));
    const guests = await scanExternalSessions({ root, now: NOW, isOwn: (id) => t.manager.owns(id) });
    expect(guests.map((g) => g.id)).toEqual([uuid(9)]);
  });

  it('a worker that ran /clear writes under a new id: that id is owned too, never a guest', async () => {
    const t = await setup();
    const w = (await t.call('agent.spawn', { projectPath: t.proj })).data as { id: string };
    const fresh = uuid(10);
    expect(t.manager.owns(fresh)).toBe(false);
    // Claude starts a new session after /clear; the hooks still come to the worker's own URL, with the new id inside.
    await t.hook(t.sp.ptys[0]!, w.id, 'SessionStart', { session_id: fresh, source: 'clear' });
    expect(t.manager.owns(fresh)).toBe(true);
    transcript('-proj', fresh, MIN, chat(t.proj));
    transcript('-proj', uuid(11), MIN, chat(t.proj));
    const guests = await scanExternalSessions({ root, now: NOW, isOwn: (id) => t.manager.owns(id) });
    expect(guests.map((g) => g.id)).toEqual([uuid(11)]);
  });

  it('returns metadata only: no message, tool output or title reaches the event the renderer gets', async () => {
    transcript('-home-demo-site', uuid(1), MIN, chat('/home/demo/site'));
    const guests = await scanExternalSessions({ root, now: NOW, isOwn: none });
    expect(guests).toHaveLength(1);
    for (const g of guests) {
      expect(Object.keys(g).sort()).toEqual(['id', 'lastActiveAt', 'name', 'projectPath']);
      expect(guestSession.safeParse(g).success).toBe(true);
    }
    expect(JSON.stringify(guests)).not.toContain(SECRET);
    // What main sends: the manager's guests.updated event, checked against the contract.
    const t = await setup();
    const ev = t.manager.guestsEvent(guests);
    expect(agentEvent.safeParse(ev).success).toBe(true);
    expect(JSON.stringify(ev)).not.toContain(SECRET);
    // ...and never through the worker list that the team tools (and so Claude) read.
    expect(t.manager.list()).toEqual([]);
  });

  it('a broken transcript never throws: bad lines are skipped and the folder name stands in', async () => {
    transcript('-garbage', uuid(1), MIN, `not json at all ${SECRET}\n{"cwd": "/unterminated`);
    transcript('-empty', uuid(2), MIN, '');
    transcript('-binary', uuid(3), MIN, '\u0000ÿþ{{{\n\u0007');
    transcript('-bad-cwd', uuid(4), MIN, [{ cwd: 42 }, { cwd: 'relative/path' }, { cwd: '/x\u0007y' }, [1, 2]]);
    transcript('-late', uuid(5), MIN, [{ type: 'summary', summary: 'x' }, ...chat('/home/demo/late')]);
    // The cwd only after a first line longer than what is read from the start: found in the tail.
    const long = `${JSON.stringify({ type: 'user', message: { content: 'y'.repeat(PEEK_BYTES * 2) } })}\n`;
    transcript(
      '-big',
      uuid(6),
      MIN,
      long +
        chat('/home/demo/big')
          .map((l) => JSON.stringify(l))
          .join('\n'),
    );
    mkdirSync(join(root, '-dir', `${uuid(7)}.jsonl`), { recursive: true }); // a folder with a transcript's name
    transcript('-side', 'agent-1a2b3c', MIN, chat('/home/demo/side')); // not a session id
    writeFileSync(join(root, 'stray.jsonl'), 'a file at the top level');

    const guests = await scanExternalSessions({ root, now: NOW, isOwn: none });
    const byId = new Map(guests.map((g) => [g.id, g]));
    expect(byId.get(uuid(1))).toMatchObject({ name: '-garbage', projectPath: '-garbage' });
    expect(byId.get(uuid(2))).toMatchObject({ projectPath: '-empty' });
    expect(byId.get(uuid(3))).toMatchObject({ projectPath: '-binary' });
    expect(byId.get(uuid(4))).toMatchObject({ projectPath: '-bad-cwd' });
    expect(byId.get(uuid(5))).toMatchObject({ name: 'late', projectPath: '/home/demo/late' });
    expect(byId.get(uuid(6))).toMatchObject({ name: 'big', projectPath: '/home/demo/big' });
    expect(byId.has(uuid(7))).toBe(false);
    expect(guests).toHaveLength(6);
    expect(JSON.stringify(guests)).not.toContain(SECRET);
  });

  it('an unreadable transcript is still listed, by its folder name', async () => {
    const file = transcript('-locked', uuid(1), MIN, chat('/home/demo/locked'));
    chmodSync(file, 0o000);
    cleanups.push(() => chmodSync(file, 0o600));
    const guests = await scanExternalSessions({ root, now: NOW, isOwn: none });
    // root can read anything; everyone else gets the fallback. Either way: no throw, one guest.
    expect(guests).toHaveLength(1);
    expect(['/home/demo/locked', '-locked']).toContain(guests[0]!.projectPath);
  });

  it('opens a transcript once: the cwd is cached by session id', async () => {
    transcript('-home-demo-site', uuid(1), MIN, chat('/home/demo/site'));
    const cache = new Map<string, string>();
    await scanExternalSessions({ root, now: NOW, isOwn: none, cwdCache: cache });
    expect(cache.get(uuid(1))).toBe('/home/demo/site');
    cache.set(uuid(1), '/from/cache');
    const [g] = await scanExternalSessions({ root, now: NOW, isOwn: none, cwdCache: cache });
    expect(g!.projectPath).toBe('/from/cache');
  });
});

describe('cwdFromLines and claudeProjectsDir', () => {
  it('takes the first top-level absolute cwd and nothing else', () => {
    expect(cwdFromLines('{"message":{"cwd":"/nested"}}\n{"cwd":"/a/b"}\n{"cwd":"/c"}')).toBe('/a/b');
    expect(cwdFromLines('{"cwd":"x"}\n{"cwd":null}\n{"cwd":')).toBeUndefined();
    expect(cwdFromLines('')).toBeUndefined();
  });
  it('follows CLAUDE_CONFIG_DIR when it is an absolute path', () => {
    expect(claudeProjectsDir({}, '/home/u')).toBe('/home/u/.claude/projects');
    expect(claudeProjectsDir({ CLAUDE_CONFIG_DIR: '/cfg' }, '/home/u')).toBe('/cfg/projects');
    expect(claudeProjectsDir({ CLAUDE_CONFIG_DIR: 'rel' }, '/home/u')).toBe('/home/u/.claude/projects');
  });
});

describe('ExternalSessions (refresh)', () => {
  const g = (n: number): GuestSession => ({
    id: uuid(n),
    name: `p${n}`,
    projectPath: `/home/demo/p${n}`,
    lastActiveAt: new Date(NOW).toISOString(),
  });

  it('scans every 10 s, not more often, and sends the list only when it changed', async () => {
    vi.useFakeTimers();
    let list = [g(1)];
    const scan = vi.fn(async () => list);
    const onChange = vi.fn();
    const ext = new ExternalSessions({ root, isOwn: none, onChange, scan, watch: null });
    await ext.start();
    expect(scan).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(9_999);
    expect(scan).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(scan).toHaveBeenCalledTimes(2);
    expect(onChange).toHaveBeenCalledTimes(1); // same list: nothing sent
    list = [g(1), g(2)];
    await vi.advanceTimersByTimeAsync(10_000);
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onChange).toHaveBeenLastCalledWith([g(1), g(2)]);
    expect(ext.current()).toEqual([g(1), g(2)]);
    list = [];
    await vi.advanceTimersByTimeAsync(10_000);
    expect(onChange).toHaveBeenLastCalledWith([]); // the last guest left
    ext.dispose();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(scan).toHaveBeenCalledTimes(4);
  });

  it('a change in the projects folder brings the next scan sooner, once per burst', async () => {
    vi.useFakeTimers();
    const scan = vi.fn(async () => [g(1)]);
    let fire = (): void => {};
    let attempts = 0;
    const watch = vi.fn((_dir: string, onEvent: () => void) => {
      attempts += 1;
      if (attempts === 1) throw new Error('ENOENT'); // folder not there yet: tried again on the next scan
      fire = onEvent;
      return { close: vi.fn() };
    });
    const ext = new ExternalSessions({ root, isOwn: none, onChange: () => {}, scan, watch });
    cleanups.push(() => ext.dispose());
    await ext.start();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(watch).toHaveBeenCalledTimes(2);
    expect(scan).toHaveBeenCalledTimes(2);
    fire();
    fire();
    fire();
    await vi.advanceTimersByTimeAsync(1000);
    expect(scan).toHaveBeenCalledTimes(3);
  });

  it('never runs two scans at once', async () => {
    let release = (): void => {};
    const scan = vi.fn(
      () =>
        new Promise<GuestSession[]>((r) => {
          release = () => r([g(1)]);
        }),
    );
    const ext = new ExternalSessions({ root, isOwn: none, onChange: () => {}, scan, watch: null });
    cleanups.push(() => ext.dispose());
    const first = ext.refresh();
    void ext.refresh();
    void ext.refresh();
    expect(scan).toHaveBeenCalledTimes(1);
    release();
    await first;
    await vi.waitFor(() => expect(scan).toHaveBeenCalledTimes(2)); // the calls during the scan: one more, not two
    release();
  });

  it('end to end over a temp folder: what reaches the window is metadata only', async () => {
    transcript('-home-demo-site', uuid(1), MIN, chat('/home/demo/site'));
    const t = await setup();
    const sent: AgentEvent[] = [];
    const ext = new ExternalSessions({
      root,
      isOwn: (id) => t.manager.owns(id),
      now: () => NOW,
      onChange: (guests) => sent.push(t.manager.guestsEvent(guests)),
      watch: null,
    });
    cleanups.push(() => ext.dispose());
    await ext.start();
    expect(sent).toHaveLength(1);
    expect(sent[0]!.type).toBe('guests.updated');
    expect(agentEvent.safeParse(sent[0]).success).toBe(true);
    expect(JSON.stringify(sent)).not.toContain(SECRET);
  });
});

describe('renderer store: guests', () => {
  const ts = new Date(NOW).toISOString();
  const guestsEv = (seq: number, guests: GuestSession[]): AgentEvent => ({
    v: 1,
    seq,
    ts,
    type: 'guests.updated',
    payload: { guests },
  });
  const guest: GuestSession = { id: uuid(1), name: 'site', projectPath: '/home/demo/site', lastActiveAt: ts };

  it('keeps guests apart from workers; a snapshot does not drop them; a new list replaces the old', () => {
    const s = new AgentStore();
    s.apply({ v: 1, seq: 1, ts, type: 'agents.snapshot', payload: { agents: [] } });
    s.apply(guestsEv(2, [guest]));
    expect(s.guests()).toEqual([guest]);
    expect(s.guest(uuid(1))).toEqual(guest);
    expect(s.list()).toEqual([]); // never a worker: no terminal, no Stop, no chat target
    expect(s.get(uuid(1))).toBeUndefined();
    s.apply({ v: 1, seq: 3, ts, type: 'agents.snapshot', payload: { agents: [] } });
    expect(s.guests()).toEqual([guest]);
    s.apply(guestsEv(4, []));
    expect(s.guests()).toEqual([]);
    expect(s.stale).toBe(false);
  });
});

describe('renderer text for guests', () => {
  afterEach(() => setLocale('uz'));
  it('says how long ago in the chosen language', () => {
    const now = new Date(NOW);
    const at = (ms: number): string => new Date(NOW - ms).toISOString();
    setLocale('uz');
    expect(agoText(at(20_000), now)).toBe('hozirgina');
    expect(agoText(at(3 * MIN), now)).toBe('3 daqiqa oldin');
    setLocale('en');
    expect(agoText(at(3 * MIN), now)).toBe('3 min ago');
    expect(agoText(at(125 * MIN), now)).toBe('2 h ago');
    setLocale('ru');
    expect(agoText(at(3 * MIN), now)).toBe('3 мин назад');
    expect(agoText('not a date', now)).toBe('');
    expect(clockText('not a date')).toBe('');
    expect(clockText(at(0))).toMatch(/^\d{2}:\d{2}$/);
  });
});
