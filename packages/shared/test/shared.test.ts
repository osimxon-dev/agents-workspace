import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  RUN_MOVES,
  TASK_MOVES,
  TERMINAL_RUN,
  TERMINAL_TASK,
  canTransitionRun,
  canTransitionTask,
  channels,
  ephemeralEvent,
  roomEvent,
  runStatus,
  taskStatus,
  toolInputs,
} from '../src/index.js';

// Written out by hand on purpose: this is the contract the tables must match.
const RUN_ALLOWED = `
planning>awaiting_approval planning>running planning>failed planning>cancelled
awaiting_approval>running awaiting_approval>failed awaiting_approval>cancelled
running>summarizing running>paused running>failed running>cancelled
summarizing>done summarizing>paused summarizing>failed summarizing>cancelled
paused>running paused>summarizing paused>failed paused>cancelled`
  .trim()
  .split(/\s+/);

const TASK_ALLOWED = `
proposed>claimed proposed>cancelled proposed>blocked
claimed>running claimed>proposed claimed>cancelled claimed>blocked claimed>failed
running>review running>failed running>cancelled running>blocked
review>done review>running review>failed review>cancelled review>blocked`
  .trim()
  .split(/\s+/);

describe('state machines', () => {
  it('allows exactly the contract run transitions', () => {
    for (const from of runStatus.options) {
      for (const to of runStatus.options) {
        expect(canTransitionRun(from, to), `${from}>${to}`).toBe(RUN_ALLOWED.includes(`${from}>${to}`));
      }
    }
  });

  it('allows exactly the contract task transitions', () => {
    for (const from of taskStatus.options) {
      for (const to of taskStatus.options) {
        expect(canTransitionTask(from, to), `${from}>${to}`).toBe(TASK_ALLOWED.includes(`${from}>${to}`));
      }
    }
  });

  it('terminal states have no way out', () => {
    expect(TERMINAL_RUN.every((s) => RUN_MOVES[s].length === 0)).toBe(true);
    expect(TERMINAL_TASK.every((s) => TASK_MOVES[s].length === 0)).toBe(true);
  });
});

describe('tool inputs', () => {
  it.each(['../x', 'a/../../x', '/etc/passwd', 'C:\\x', '\\\\server\\share', '.git/config', 'a/.GIT/hooks', 'a\0b'])(
    'rejects %j',
    (path) => expect(toolInputs.write_file.safeParse({ path, content: '' }).success).toBe(false),
  );

  it('accepts ordinary relative paths', () => {
    for (const path of ['index.html', 'src/app.ts', '.gitignore', 'a..b/c']) {
      expect(toolInputs.read_file.safeParse({ path }).success, path).toBe(true);
    }
  });

  it('rejects unknown fields', () => {
    expect(toolInputs.run_command.safeParse({ command: 'ls', cwd: '/' }).success).toBe(false);
  });
});

describe('ipc', () => {
  it('does not let the renderer name a folder', () => {
    expect(channels['project.pick'].input.safeParse({ path: '/home' }).success).toBe(false);
  });
});

describe('demo run fixture', () => {
  const raw: unknown[] = JSON.parse(readFileSync(new URL('../fixtures/demo-run.json', import.meta.url), 'utf8'));
  const events = () => raw.map((e) => roomEvent.parse(e));

  it('every event passes the schema and seq has no gap', () => {
    expect(events().map((e) => e.seq)).toEqual(raw.map((_, i) => i + 1));
  });

  it('covers a whole run including permission, file changes and undo', () => {
    const parsed = events();
    for (const type of ['permission.requested', 'permission.resolved', 'file.changed', 'file.reverted'] as const) {
      expect(
        parsed.some((e) => e.type === type),
        type,
      ).toBe(true);
    }
    const statuses = parsed.flatMap((e) => (e.type === 'run.updated' ? [e.payload.status] : []));
    expect(statuses.at(-1)).toBe('done');
    statuses.slice(1).forEach((to, i) => {
      const from = statuses[i]!;
      if (from !== to) expect(canTransitionRun(from, to), `${from}>${to}`).toBe(true);
    });
  });

  it('moves every task only along allowed transitions', () => {
    const last = new Map<string, (typeof taskStatus.options)[number]>();
    for (const event of events()) {
      if (event.type !== 'task.created' && event.type !== 'task.updated') continue;
      const from = last.get(event.payload.id);
      if (from && from !== event.payload.status) {
        expect(canTransitionTask(from, event.payload.status), `${from}>${event.payload.status}`).toBe(true);
      }
      last.set(event.payload.id, event.payload.status);
    }
    expect([...last.values()].every((s) => s === 'done')).toBe(true);
  });

  it('ephemeral events carry no seq', () => {
    expect(ephemeralEvent.options.every((o) => !('seq' in o.shape))).toBe(true);
  });
});
