// Pure timeline formatting, sorting, truncation, and filtering. No DOM, so it is unit tested.
import type { ChatMsg } from '../chat/chatModel';
import { formatChatMessageText } from '../chat/chatModel';
import { shortPath } from '../utils/diff';

export type TimelineKind = 'task' | 'file' | 'chat' | 'permission';

export const TIMELINE_MAX_ROWS = 500;
export const TIMELINE_MAX_TEXT = 120;

export interface TimelineRow {
  id: string;
  at: string;
  atMs: number;
  seq: number;
  workerId: string;
  workerName: string;
  kind: TimelineKind;
  text: string;
}

export interface TimelineFormatters {
  nameOf: (id: string) => string;
  userLabel: string;
  systemLabel: string;
  /** Shown for a task nobody has taken yet (not the same as AgentLounge itself). */
  unassignedLabel: string;
  translate: (key: string, vars?: Record<string, string | number>) => string;
}

export function truncateTimelineText(raw: string, max = TIMELINE_MAX_TEXT): string {
  const clean = raw.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  if (max <= 1) return clean.slice(0, Math.max(0, max));
  return `${clean.slice(0, max - 1)}…`;
}

const trOr = (translate: TimelineFormatters['translate'], key: string, fallback: string): string => {
  const out = translate(key);
  return out === key ? fallback : out;
};

const toMs = (at: string): number => {
  const n = Date.parse(at);
  return Number.isNaN(n) ? 0 : n;
};

const asRecord = (v: unknown): Record<string, unknown> | null =>
  typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : null;

const str = (v: unknown): string => (typeof v === 'string' ? v : '');

/** Converts one AgentEvent (or unknown event object) into a timeline row, or null if unsupported/malformed. */
export function eventToTimelineRow(event: unknown, fmt: TimelineFormatters): TimelineRow | null {
  const ev = asRecord(event);
  if (!ev) return null;
  const type = str(ev['type']);
  const payload = asRecord(ev['payload']);
  if (!type || !payload) return null;
  const seq = typeof ev['seq'] === 'number' && Number.isFinite(ev['seq']) ? ev['seq'] : 0;
  const evTs = str(ev['ts']);

  switch (type) {
    case 'task.updated': {
      const id = str(payload['id']);
      const title = str(payload['title']);
      const status = str(payload['status']);
      if (!id || !title) return null;
      const assigneeId = str(payload['assigneeId']);
      const workerId = assigneeId || 'unassigned';
      const workerName = assigneeId ? fmt.nameOf(assigneeId) : fmt.unassignedLabel;
      const statusText = status ? trOr(fmt.translate, `task.${status}`, status) : '';
      const text = truncateTimelineText(statusText ? `${title} · ${statusText}` : title);
      return {
        id: `task:${id}:${status}:${seq}:${evTs}`,
        at: evTs,
        atMs: toMs(evTs),
        seq,
        workerId,
        workerName,
        kind: 'task',
        text,
      };
    }
    case 'file.changed': {
      const sessionId = str(payload['sessionId']);
      const path = str(payload['path']);
      const kind = str(payload['kind']);
      if (!sessionId || !path) return null;
      const at = str(payload['at']) || evTs;
      const kindText = kind ? trOr(fmt.translate, `timeline.file.${kind}`, kind) : '';
      const short = shortPath(path);
      const text = truncateTimelineText(kindText ? `${kindText}: ${short}` : short);
      return {
        id: `file:${sessionId}:${at}:${path}`,
        at,
        atMs: toMs(at),
        seq,
        workerId: sessionId,
        workerName: fmt.nameOf(sessionId),
        kind: 'file',
        text,
      };
    }
    case 'chat.message': {
      const id = str(payload['id']);
      const from = str(payload['from']);
      if (!id || !from) return null;
      const at = str(payload['at']) || evTs;
      const workerName = from === 'user' ? fmt.userLabel : from === 'system' ? fmt.systemLabel : fmt.nameOf(from);
      const msg = payload as unknown as Pick<ChatMsg, 'text' | 'key' | 'params'>;
      const body = formatChatMessageText(
        {
          text: str(msg.text),
          ...(typeof msg.key === 'string' ? { key: msg.key } : {}),
          ...(asRecord(msg.params) ? { params: msg.params as Record<string, string | number> } : {}),
        },
        fmt.translate,
      );
      return {
        id: `chat:${id}`,
        at,
        atMs: toMs(at),
        seq,
        workerId: from,
        workerName,
        kind: 'chat',
        text: truncateTimelineText(body),
      };
    }
    case 'permission.requested': {
      const requestId = str(payload['requestId']);
      const sessionId = str(payload['sessionId']);
      if (!requestId || !sessionId) return null;
      const at = str(payload['requestedAt']) || evTs;
      const summary = str(payload['summary']) || str(payload['tool']);
      return {
        id: `perm:${requestId}`,
        at,
        atMs: toMs(at),
        seq,
        workerId: sessionId,
        workerName: fmt.nameOf(sessionId),
        kind: 'permission',
        text: truncateTimelineText(summary),
      };
    }
    default:
      return null;
  }
}

/** Deduplicates, sorts chronologically (oldest first), and keeps at most the newest `maxRows` entries. */
export function buildTimelineRows(
  events: readonly unknown[],
  fmt: TimelineFormatters,
  maxRows = TIMELINE_MAX_ROWS,
): TimelineRow[] {
  const byId = new Map<string, TimelineRow>();
  for (const ev of events) {
    const row = eventToTimelineRow(ev, fmt);
    if (row) byId.set(row.id, row);
  }
  const sorted = [...byId.values()].sort((a, b) => a.atMs - b.atMs || a.seq - b.seq);
  return sorted.length > maxRows ? sorted.slice(-maxRows) : sorted;
}

export function filterTimelineRows(
  rows: readonly TimelineRow[],
  filter: { workerId?: string; kind?: TimelineKind | 'all' },
): TimelineRow[] {
  const w = filter.workerId;
  const k = filter.kind;
  return rows.filter((r) => (!w || w === 'all' || r.workerId === w) && (!k || k === 'all' || r.kind === k));
}
