import { describe, expect, it } from 'vitest';
import {
  buildTimelineRows,
  eventToTimelineRow,
  filterTimelineRows,
  TIMELINE_MAX_ROWS,
  TIMELINE_MAX_TEXT,
  truncateTimelineText,
  type TimelineFormatters,
} from '../src/renderer/panels/timelineModel';

const names: Record<string, string> = {
  a1: 'Ali',
  a2: 'Vali',
};

const translations: Record<string, string> = {
  'task.running': 'bajarilmoqda',
  'timeline.file.edit': 'tahrirlandi',
  'chat.system.reassigned': 'Vazifa {name} ga berildi',
};

const fmt: TimelineFormatters = {
  nameOf: (id) => names[id] ?? id,
  userLabel: 'Siz',
  systemLabel: 'AgentLounge',
  unassignedLabel: 'Tayinlanmagan',
  translate: (key, vars) => {
    let s = translations[key] ?? key;
    if (vars) {
      for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
    }
    return s;
  },
};

describe('timelineModel', () => {
  it('converts all 4 supported event kinds into timeline rows', () => {
    const task = eventToTimelineRow(
      {
        v: 1,
        seq: 1,
        ts: '2026-12-03T10:00:01.000Z',
        type: 'task.updated',
        payload: { id: 't1', title: 'Landing', status: 'running', assigneeId: 'a1' },
      },
      fmt,
    );
    const file = eventToTimelineRow(
      {
        v: 1,
        seq: 2,
        ts: '2026-12-03T10:00:02.000Z',
        type: 'file.changed',
        payload: { sessionId: 'a2', path: '/repo/src/app.ts', kind: 'edit', at: '2026-12-03T10:00:02.000Z' },
      },
      fmt,
    );
    const chat = eventToTimelineRow(
      {
        v: 1,
        seq: 3,
        ts: '2026-12-03T10:00:03.000Z',
        type: 'chat.message',
        payload: { id: 'm1', from: 'user', to: 'all', text: 'Salom jamoa', at: '2026-12-03T10:00:03.000Z' },
      },
      fmt,
    );
    const perm = eventToTimelineRow(
      {
        v: 1,
        seq: 4,
        ts: '2026-12-03T10:00:04.000Z',
        type: 'permission.requested',
        payload: {
          requestId: 'p1',
          sessionId: 'a1',
          tool: 'Bash',
          summary: 'Bash: pnpm test',
          answerable: true,
          requestedAt: '2026-12-03T10:00:04.000Z',
        },
      },
      fmt,
    );

    expect(task).toMatchObject({ kind: 'task', workerId: 'a1', workerName: 'Ali', text: 'Landing · bajarilmoqda' });
    expect(file).toMatchObject({
      kind: 'file',
      workerId: 'a2',
      workerName: 'Vali',
      text: 'tahrirlandi: /repo/src/app.ts',
    });
    expect(chat).toMatchObject({ kind: 'chat', workerId: 'user', workerName: 'Siz', text: 'Salom jamoa' });
    expect(perm).toMatchObject({ kind: 'permission', workerId: 'a1', workerName: 'Ali', text: 'Bash: pnpm test' });
  });

  it('labels a task nobody has taken as unassigned, not as AgentLounge', () => {
    const row = eventToTimelineRow(
      {
        v: 1,
        seq: 1,
        ts: '2026-12-03T10:00:00.000Z',
        type: 'task.updated',
        payload: { id: 't9', title: 'Docs', status: 'proposed' },
      },
      fmt,
    );
    expect(row).toMatchObject({ workerId: 'unassigned', workerName: 'Tayinlanmagan', kind: 'task' });
  });

  it('returns null and does not throw for unknown or malformed events', () => {
    expect(eventToTimelineRow(null, fmt)).toBeNull();
    expect(eventToTimelineRow(undefined, fmt)).toBeNull();
    expect(eventToTimelineRow('bad', fmt)).toBeNull();
    expect(eventToTimelineRow({ type: 'unknown.event', payload: { x: 1 } }, fmt)).toBeNull();
    expect(eventToTimelineRow({ type: 'terminal.data', payload: { id: 'a1', data: 'hi' } }, fmt)).toBeNull();
    expect(eventToTimelineRow({ type: 'chat.message', payload: {} }, fmt)).toBeNull();
    expect(() =>
      buildTimelineRows([{ type: 'future.event', ts: '2026-12-03T10:00:00.000Z', payload: {} }], fmt),
    ).not.toThrow();
  });

  it('sorts chronologically by timestamp and breaks ties by seq', () => {
    const rows = buildTimelineRows(
      [
        {
          v: 1,
          seq: 10,
          ts: '2026-12-03T10:00:05.000Z',
          type: 'chat.message',
          payload: { id: 'm3', from: 'a1', to: 'all', text: 'third', at: '2026-12-03T10:00:05.000Z' },
        },
        {
          v: 1,
          seq: 5,
          ts: '2026-12-03T10:00:01.000Z',
          type: 'chat.message',
          payload: { id: 'm2', from: 'a1', to: 'all', text: 'second', at: '2026-12-03T10:00:01.000Z' },
        },
        {
          v: 1,
          seq: 2,
          ts: '2026-12-03T10:00:01.000Z',
          type: 'chat.message',
          payload: { id: 'm1', from: 'a1', to: 'all', text: 'first', at: '2026-12-03T10:00:01.000Z' },
        },
      ],
      fmt,
    );
    expect(rows.map((r) => r.text)).toEqual(['first', 'second', 'third']);
  });

  it('deduplicates identical events into a single row', () => {
    const ev = {
      v: 1,
      seq: 1,
      ts: '2026-12-03T10:00:00.000Z',
      type: 'chat.message',
      payload: { id: 'dup-1', from: 'a1', to: 'all', text: 'Bir marta', at: '2026-12-03T10:00:00.000Z' },
    };
    const rows = buildTimelineRows([ev, ev], fmt);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.text).toBe('Bir marta');
  });

  it('keeps only the newest 500 rows out of 600 events', () => {
    const events = Array.from({ length: 600 }, (_, i) => ({
      v: 1,
      seq: i + 1,
      ts: new Date(Date.UTC(2026, 11, 3, 10, 0, 0) + i * 1000).toISOString(),
      type: 'chat.message',
      payload: {
        id: `m-${i}`,
        from: 'a1',
        to: 'all',
        text: `msg-${i}`,
        at: new Date(Date.UTC(2026, 11, 3, 10, 0, 0) + i * 1000).toISOString(),
      },
    }));
    const rows = buildTimelineRows(events, fmt);
    expect(rows).toHaveLength(TIMELINE_MAX_ROWS);
    expect(rows[0]?.text).toBe('msg-100');
    expect(rows[rows.length - 1]?.text).toBe('msg-599');
  });

  it('truncates 200-char text to 120 chars ending with ellipsis', () => {
    const long = 'a'.repeat(200);
    const out = truncateTimelineText(long);
    expect(out).toHaveLength(TIMELINE_MAX_TEXT);
    expect(out.endsWith('…')).toBe(true);
  });

  it('filters by worker and kind, and returns all for "all"', () => {
    const rows = buildTimelineRows(
      [
        {
          v: 1,
          seq: 1,
          ts: '2026-12-03T10:00:01.000Z',
          type: 'chat.message',
          payload: { id: 'm1', from: 'a1', to: 'all', text: 'hi', at: '2026-12-03T10:00:01.000Z' },
        },
        {
          v: 1,
          seq: 2,
          ts: '2026-12-03T10:00:02.000Z',
          type: 'file.changed',
          payload: { sessionId: 'a2', path: '/x.ts', kind: 'edit', at: '2026-12-03T10:00:02.000Z' },
        },
      ],
      fmt,
    );
    expect(filterTimelineRows(rows, { workerId: 'all', kind: 'all' })).toHaveLength(2);
    expect(filterTimelineRows(rows, { workerId: 'a1', kind: 'all' })).toHaveLength(1);
    expect(filterTimelineRows(rows, { workerId: 'all', kind: 'file' })).toHaveLength(1);
    expect(filterTimelineRows(rows, { workerId: 'a1', kind: 'file' })).toHaveLength(0);
  });

  it('translates keyed system chat messages', () => {
    const row = eventToTimelineRow(
      {
        v: 1,
        seq: 1,
        ts: '2026-12-03T10:00:01.000Z',
        type: 'chat.message',
        payload: {
          id: 'sys-1',
          from: 'system',
          to: 'all',
          text: 'fallback text',
          key: 'chat.system.reassigned',
          params: { name: 'Ali' },
          at: '2026-12-03T10:00:01.000Z',
        },
      },
      fmt,
    );
    expect(row).toMatchObject({ workerId: 'system', workerName: 'AgentLounge', text: 'Vazifa Ali ga berildi' });
  });
});
