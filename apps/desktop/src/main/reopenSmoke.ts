// Real-claude "close and reopen" smoke (stage C). Run through scripts/smoke-reopen.mjs, never by the app itself.
//   phase 1: spawn two real workers, give each a secret word, wait until each answers (Stop hook), quit through app.quit().
//   phase 2: new process, same userData: both workers must be in the snapshot as `exited`; resume both with --resume and
//            check Claude still knows the secret (read from its own transcript) and that SessionStart said source=resume.
import { existsSync } from 'node:fs';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { AgentEvent } from '@agentlounge/shared';
import type { AgentManager } from './agents/manager.js';

const seen = new Map<string, Set<string>>();
const sources = new Map<string, string>();
export function recordSmokeEvent(e: AgentEvent): void {
  if (e.type === 'agent.updated' && e.payload.patch.status) {
    (seen.get(e.payload.id) ?? seen.set(e.payload.id, new Set()).get(e.payload.id))!.add(e.payload.patch.status);
  }
}
export function recordSmokeHook(id: string, event: string, payload: Record<string, unknown>): void {
  if (event === 'SessionStart' && typeof payload['source'] === 'string') sources.set(id, payload['source']);
}

const log = (msg: string): void => console.log(`reopen-smoke ${msg}`);
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
// eslint-disable-next-line no-control-regex
const plain = (s: string): string => s.replace(/\x1b\[[0-9;?]*[ -/]*[@-~]|\x1b\][^\x07]*\x07/g, '');

/** Types `prompt` once the Claude input box is ready (answering the folder-trust dialog on the way) and waits for Stop. */
async function ask(m: AgentManager, id: string, prompt: string, timeoutMs = 90_000): Promise<void> {
  const t0 = Date.now();
  seen.delete(id);
  let sent = false;
  let skip = 0; // characters of the (whitespace-free) output already handled; the dialog text stays in the buffer afterwards
  let trusted = false;
  let lastLen = -1;
  let lastChangeAt = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const status = m.list().find((a) => a.id === id)?.status;
    // The TUI moves the cursor instead of printing spaces, so match with all whitespace removed.
    const full = plain(m.replay(id).data).replace(/\s+/g, '');
    const fresh = full.slice(skip);
    if (fresh.length !== lastLen) {
      lastLen = fresh.length;
      lastChangeAt = Date.now();
    }
    if (!sent) {
      if (!trusted && /Yes,Itrustthisfolder/.test(fresh)) {
        trusted = true; // once: the repaint after Down shows the dialog text again
        // The dialog's default is "No, exit": move down to "Yes, I trust this folder" first.
        await sleep(1200); // keys sent while the dialog is still starting are mis-handled (Claude exits)
        const before = m.replay(id).data.length;
        m.input(id, '\x1b[B');
        for (let i = 0; i < 10 && !/❯\s*Yes/.test(plain(m.replay(id).data.slice(before))); i += 1) await sleep(200);
        m.input(id, '\r');
        skip = full.length;
        lastLen = 0;
        lastChangeAt = Date.now();
        log(`${id.slice(0, 8)} answered trust dialog (Down, Enter)`);
      } else if (fresh.length > 200 && Date.now() - lastChangeAt > 2500) {
        // Output has been quiet for 2.5 s after the banner: the input box is ready.
        m.input(id, prompt);
        await sleep(400);
        m.input(id, '\r');
        sent = true;
        log(`${id.slice(0, 8)} prompt sent after ${Date.now() - t0}ms`);
      }
    } else if (seen.get(id)?.has('thinking') && status === 'idle') {
      log(`${id.slice(0, 8)} Stop -> idle after ${Date.now() - t0}ms`);
      return;
    }
    await sleep(500);
  }
  throw new Error(
    `timeout waiting for ${id.slice(0, 8)} (sent=${sent}, status=${m.list().find((a) => a.id === id)?.status}, tail=${JSON.stringify(plain(m.replay(id).data).slice(-300))})`,
  );
}

async function lastAssistantText(id: string): Promise<string> {
  const root = join(homedir(), '.claude', 'projects');
  for (const dir of await readdir(root)) {
    const f = join(root, dir, `${id}.jsonl`);
    if (!existsSync(f)) continue;
    const lines = (await readFile(f, 'utf8')).split('\n').filter(Boolean);
    for (let i = lines.length - 1; i >= 0; i -= 1) {
      try {
        const o = JSON.parse(lines[i]!) as { type?: string; message?: { content?: unknown } };
        if (o.type !== 'assistant') continue;
        const c = o.message?.content;
        const text = Array.isArray(c)
          ? c.map((p: { type?: string; text?: string }) => (p.type === 'text' ? (p.text ?? '') : '')).join('')
          : String(c ?? '');
        if (text.trim()) return text;
      } catch {
        /* skip bad line */
      }
    }
  }
  return '';
}

export async function runReopenSmoke(m: AgentManager, quit: (code: number) => void): Promise<void> {
  const phase = process.env['AGENTLOUNGE_REOPEN_SMOKE'];
  const dirs = JSON.parse(process.env['AGENTLOUNGE_REOPEN_DIRS'] ?? '[]') as string[];
  const stateFile = process.env['AGENTLOUNGE_REOPEN_STATE'] ?? '';
  try {
    if (phase === '1') {
      const secrets = ['PINEAPPLE-42', 'KUMQUAT-77'];
      const agents = [];
      for (const [i, dir] of dirs.entries())
        agents.push(
          await m.spawn({ projectPath: dir, name: `Smoke ${i + 1}`, role: i === 0 ? 'frontend' : undefined }),
        );
      log(`spawned ${agents.map((a) => a.id).join(',')}`);
      await Promise.all(
        agents.map((a, i) =>
          ask(m, a.id, `Remember the secret word ${secrets[i]}. Do not use any tools. Reply with only: OK`),
        ),
      );
      await writeFile(
        stateFile,
        JSON.stringify({
          agents: agents.map((a, i) => ({
            id: a.id,
            name: a.name,
            role: a.role,
            projectPath: a.projectPath,
            secret: secrets[i],
          })),
        }),
      );
      log('PHASE1 OK quitting through app.quit()');
      quit(0);
      return;
    }
    const state = JSON.parse(await readFile(stateFile, 'utf8')) as {
      agents: { id: string; name: string; role: string; projectPath: string; secret: string }[];
    };
    const snap = m.snapshot();
    const listed = snap.type === 'agents.snapshot' ? snap.payload.agents : [];
    log(`snapshot has ${listed.length} agents: ${listed.map((a) => `${a.name}/${a.status}`).join(', ')}`);
    for (const s of state.agents) {
      const a = listed.find((x) => x.id === s.id);
      if (!a || a.status !== 'exited' || a.name !== s.name || a.role !== s.role || a.projectPath !== s.projectPath)
        throw new Error(`worker ${s.id} not restored correctly: ${JSON.stringify(a)}`);
    }
    if (listed.length !== state.agents.length) throw new Error('snapshot has extra workers');
    log('SNAPSHOT OK (both restored as exited, same id/name/role/folder)');
    for (const s of state.agents) {
      const r = await m.resume(s.id);
      if (r.id !== s.id) throw new Error('resume changed the id');
    }
    await Promise.all(
      state.agents.map((s) =>
        ask(m, s.id, 'What was the secret word I told you? Do not use any tools. Reply with only the word.'),
      ),
    );
    for (const s of state.agents) {
      // The transcript is flushed a moment after Stop: poll for up to 10 s.
      let answer = await lastAssistantText(s.id);
      for (let i = 0; i < 20 && !answer.includes(s.secret); i += 1) {
        await sleep(500);
        answer = await lastAssistantText(s.id);
      }
      const src = sources.get(s.id);
      log(`${s.name}: SessionStart source=${src}, answer=${JSON.stringify(answer.slice(0, 80))}`);
      if (src !== 'resume') throw new Error(`SessionStart source was ${src}`);
      if (!answer.includes(s.secret)) throw new Error(`${s.name} forgot the secret`);
    }
    log('PHASE2 OK');
    quit(0);
  } catch (e) {
    log(`FAILED ${e instanceof Error ? e.message : String(e)}`);
    quit(1);
  }
}

/** Real-claude chat smoke (G3): the user writes in the team chat, the idle worker answers with team_post. Run via scripts/smoke-chat.mjs. */
export async function runChatSmoke(m: AgentManager, events: AgentEvent[], quit: (code: number) => void): Promise<void> {
  const dir = (JSON.parse(process.env['AGENTLOUNGE_REOPEN_DIRS'] ?? '[]') as string[])[0] ?? '';
  const t0 = Date.now();
  const stamp = (): string => `${Date.now() - t0}ms`;
  try {
    const a = await m.spawn({ projectPath: dir, name: 'Chatty', role: 'helper' });
    let trusted = false;
    let sentAt = 0;
    let permission = false;
    let lastTail = '';
    while (Date.now() - t0 < 120_000) {
      if (!m.list().some((x) => x.id === a.id))
        throw new Error(`worker exited; last screen: ${JSON.stringify(lastTail)}`);
      const status = m.list().find((x) => x.id === a.id)?.status;
      if (status === 'waiting_permission') permission = true;
      lastTail = plain(m.replay(a.id).data).slice(-600);
      const full = plain(m.replay(a.id).data).replace(/\s+/g, '');
      if (!trusted && /Yes,Itrustthisfolder/.test(full)) {
        trusted = true;
        await sleep(1200); // let the dialog finish starting: keys sent too early are mis-handled
        const before = m.replay(a.id).data.length;
        m.input(a.id, '\x1b[B');
        for (let i = 0; i < 10 && !/❯\s*Yes/.test(plain(m.replay(a.id).data.slice(before))); i += 1) await sleep(200);
        m.input(a.id, '\r');
        log(`${stamp()} answered trust dialog`);
      }
      if (
        !sentAt &&
        (trusted || status === 'idle') &&
        events.some((e) => e.type === 'agent.updated' || sources.has(a.id)) &&
        sources.has(a.id)
      ) {
        // SessionStart has arrived: write in the chat, as the UI would. Nothing is typed into the terminal by us.
        const msg = m.sendChat(
          'Please answer in the team chat with exactly this text: PONG-7731. Do not use any other tools.',
          'all',
        );
        sentAt = Date.now();
        log(`${stamp()} user wrote chat message ${msg.id.slice(0, 8)} (SessionStart seen)`);
      }
      const reply = events.find((e) => e.type === 'chat.message' && e.payload.from === a.id);
      if (reply && reply.type === 'chat.message') {
        log(
          `${stamp()} agent replied via team_post after ${Date.now() - sentAt}ms: ${JSON.stringify(reply.payload.text.slice(0, 80))}`,
        );
        log(
          `permission prompt seen: ${permission}; chat text typed into terminal by AgentLounge: never (only the fixed [AgentLounge] nudge line)`,
        );
        if (!reply.payload.text.includes('PONG-7731')) throw new Error('reply does not contain PONG-7731');
        if (permission) throw new Error('a permission prompt appeared (allowedTools did not cover the team tools)');
        log('CHAT OK');
        quit(0);
        return;
      }
      await sleep(400);
    }
    throw new Error(
      `no reply within 120 s (status=${m.list()[0]?.status}, tail=${JSON.stringify(plain(m.replay(a.id).data).slice(-300))})`,
    );
  } catch (e) {
    log(`FAILED ${e instanceof Error ? e.message : String(e)}`);
    quit(1);
  }
}

/** Waits for SessionStart of a fresh worker, answering the folder-trust dialog on the way (Down, then Enter, only once). */
async function bringUp(m: AgentManager, id: string, timeoutMs = 60_000): Promise<void> {
  const t0 = Date.now();
  let trusted = false;
  while (Date.now() - t0 < timeoutMs) {
    if (!m.list().some((x) => x.id === id)) throw new Error(`worker ${id.slice(0, 8)} exited during start-up`);
    if (sources.has(id)) return;
    const full = plain(m.replay(id).data).replace(/\s+/g, '');
    if (!trusted && /Yes,Itrustthisfolder/.test(full)) {
      trusted = true;
      await sleep(1200);
      const before = m.replay(id).data.length;
      m.input(id, '\x1b[B');
      for (let i = 0; i < 10 && !/❯\s*Yes/.test(plain(m.replay(id).data.slice(before))); i += 1) await sleep(200);
      m.input(id, '\r');
    }
    await sleep(300);
  }
  throw new Error(`worker ${id.slice(0, 8)} did not reach SessionStart`);
}

/**
 * Real-claude team smoke (G8): coordinator Cora and worker Wes. The "user" gives a command; Cora must propose a plan with two
 * tasks; nothing may run before approval; after approval both agents claim and finish a task; Cora posts a summary; Stop works.
 */
export async function runTeamSmoke(m: AgentManager, events: AgentEvent[], quit: (code: number) => void): Promise<void> {
  const dir = (JSON.parse(process.env['AGENTLOUNGE_REOPEN_DIRS'] ?? '[]') as string[])[0] ?? '';
  const t0 = Date.now();
  const stamp = (): string => `${Math.round((Date.now() - t0) / 1000)}s`;
  type PlanPayload = {
    id: string;
    status: string;
    tasks: { key: string; status: string; assigneeId?: string; result?: string }[];
  };
  const plans = (): PlanPayload[] =>
    events.filter((e) => e.type === 'plan.updated').map((e) => e.payload as PlanPayload);
  const waitFor = async (what: string, ok: () => boolean, ms: number): Promise<void> => {
    const s = Date.now();
    while (Date.now() - s < ms) {
      if (ok()) return;
      await sleep(500);
    }
    throw new Error(`timeout (${ms / 1000}s) waiting for: ${what}`);
  };
  try {
    const cora = await m.spawn({ projectPath: dir, name: 'Cora', role: 'coordinator' });
    const wes = await m.spawn({ projectPath: dir, name: 'Wes', role: 'helper' });
    await Promise.all([bringUp(m, cora.id), bringUp(m, wes.id)]);
    log(`${stamp()} both workers are up`);
    await sleep(2500);
    m.sendChat(
      'Please make a plan with exactly two tiny tasks and nothing else. Task 1: key "w", assignee Wes, title "Say alpha", brief "Report the single word ALPHA as your result.", acceptance "The result is ALPHA". Task 2: key "c", assignee Cora (you), title "Say bravo", brief "Report the single word BRAVO as your result.", acceptance "The result is BRAVO". No dependencies. Do not use any other tools.',
      'all',
      'command',
    );
    log(`${stamp()} user sent the command`);
    await waitFor(
      'a proposed plan with 2 tasks',
      () => plans().some((p) => p.status === 'proposed' && p.tasks.length === 2),
      150_000,
    );
    const proposed = plans()
      .filter((p) => p.status === 'proposed')
      .at(-1)!;
    log(`${stamp()} plan proposed: ${proposed.tasks.map((t) => `${t.key}:${t.status}`).join(', ')}`);
    await sleep(12_000); // give the agents time to misbehave: nothing may start before approval
    const early = plans().at(-1)!;
    if (early.status !== 'proposed' || early.tasks.some((t) => t.status !== 'proposed'))
      throw new Error(`tasks moved before approval: ${JSON.stringify(early)}`);
    log(`${stamp()} still unapproved after 12 s: nothing started (good)`);
    m.approvePlan(proposed.id);
    log(`${stamp()} user approved`);
    await waitFor('plan done', () => plans().at(-1)?.status === 'done', 300_000);
    const done = plans().at(-1)!;
    log(
      `${stamp()} plan done: ${done.tasks.map((t) => `${t.key}:${t.status}:${JSON.stringify(t.result)}`).join(' | ')}`,
    );
    const byKey = Object.fromEntries(done.tasks.map((t) => [t.key, t]));
    if (byKey['w']?.status !== 'done' || !byKey['w'].result?.includes('ALPHA') || byKey['w'].assigneeId !== wes.id)
      throw new Error('Wes did not finish task w with ALPHA');
    if (byKey['c']?.status !== 'done' || !byKey['c'].result?.includes('BRAVO') || byKey['c'].assigneeId !== cora.id)
      throw new Error('Cora did not finish task c with BRAVO');
    const after = events.length;
    await waitFor(
      'a final summary from the coordinator',
      () =>
        events
          .slice(after - 1)
          .some(
            (e) =>
              e.type === 'chat.message' &&
              e.payload.from === cora.id &&
              /ALPHA/i.test(e.payload.text) &&
              /BRAVO/i.test(e.payload.text),
          ),
      120_000,
    );
    const summary = events.filter((e) => e.type === 'chat.message' && e.payload.from === cora.id).at(-1);
    log(
      `${stamp()} final summary: ${JSON.stringify(summary?.type === 'chat.message' ? summary.payload.text.slice(0, 200) : '')}`,
    );
    const notices = events.filter((e) => e.type === 'team.notice').map((e) => (e.payload as { kind: string }).kind);
    if (notices.length > 0) throw new Error(`unexpected team notices: ${notices.join(',')}`);
    const agentPosts = events.filter((e) => e.type === 'chat.message' && e.payload.from !== 'user').length;
    log(`agent messages in total: ${agentPosts}; notices: none`);
    // Stop with kill: processes end, workers stay in the list as exited
    m.stopTeam(true);
    await waitFor('workers stopped', () => m.list().every((a) => a.status === 'exited'), 15_000);
    log(`${stamp()} Stop(kill) ended both processes, workers listed as exited`);
    log('TEAM OK');
    quit(0);
  } catch (e) {
    log(`FAILED ${e instanceof Error ? e.message : String(e)}`);
    for (const a of m.list()) {
      try {
        log(`tail ${a.name}: ${JSON.stringify(plain(m.replay(a.id).data).slice(-400))}`);
      } catch {
        /* gone */
      }
    }
    quit(1);
  }
}
