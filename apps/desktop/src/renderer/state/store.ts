// Agent list kept in step with main's events. Pure: no DOM, so it is unit tested.
import type { AgentEvent, AgentSession, GuestSession, LimitWindow } from '@teamhouse/shared';

export interface PendingPermission {
  requestId: string;
  sessionId: string;
  tool: string;
  summary: string;
  answerable: boolean;
  requestedAt: string;
}
/** Latest usage seen. `limitLeftPct` stays undefined while the source does not report it: unknown is shown, never a guess. */
export interface UsageState {
  inputTokens: number;
  outputTokens: number;
  limitLeftPct?: number;
}
/** The 5-hour and weekly windows as Claude last reported them (account-wide). A window not reported is absent. */
export interface LimitWindows {
  fiveHour?: LimitWindow;
  weekly?: LimitWindow;
}

export type Listener = () => void;

export class AgentStore {
  private map = new Map<string, AgentSession>();
  /** Terminal sessions (not started here): shown, never controlled. Kept apart so no worker action can reach them. */
  private guestMap = new Map<string, GuestSession>();
  private taskMap = new Map<string, { id: string; title: string; status: string }>();
  private permMap = new Map<string, PendingPermission>();
  private usageBySession = new Map<string, UsageState>();
  private lastLimits: LimitWindows | undefined;
  private changeBump = 0;
  private listeners = new Set<Listener>();
  private lastSeq = 0;
  /** True once a gap in `seq` was seen: the list may be out of date until the next snapshot. */
  stale = false;

  list(): AgentSession[] {
    return [...this.map.values()];
  }
  get(id: string): AgentSession | undefined {
    return this.map.get(id);
  }
  guests(): GuestSession[] {
    return [...this.guestMap.values()];
  }
  guest(id: string): GuestSession | undefined {
    return this.guestMap.get(id);
  }
  tasks(): { id: string; title: string; status: string }[] {
    return [...this.taskMap.values()];
  }
  /** Open permission requests, oldest first. */
  permissions(): PendingPermission[] {
    return [...this.permMap.values()].sort((a, b) => a.requestedAt.localeCompare(b.requestedAt));
  }
  /** Latest limit left (account-wide; any session carries it). Undefined = unknown. */
  limitLeftPct(now: Date = new Date()): number | undefined {
    // With windows known the single number is their lower one (a window that already reset no longer counts).
    const w = this.limits(now);
    if (w) return Math.round(Math.min(...[w.fiveHour, w.weekly].flatMap((x) => (x ? [x.leftPct] : []))));
    if (this.lastLimits) return undefined; // every window reported has reset: unknown, not an old number
    let best: { pct: number } | undefined;
    for (const u of this.usageBySession.values())
      if (u.limitLeftPct !== undefined && (!best || u.limitLeftPct < best.pct)) best = { pct: u.limitLeftPct };
    return best?.pct;
  }
  /** The latest per-window limits main reported (already merged across sessions), without windows that already reset. */
  limits(now: Date = new Date()): LimitWindows | undefined {
    const live = (w: LimitWindow | undefined): LimitWindow | undefined =>
      w && !(w.resetsAt && Date.parse(w.resetsAt) <= now.getTime()) ? w : undefined;
    const fiveHour = live(this.lastLimits?.fiveHour);
    const weekly = live(this.lastLimits?.weekly);
    return fiveHour || weekly ? { ...(fiveHour ? { fiveHour } : {}), ...(weekly ? { weekly } : {}) } : undefined;
  }
  usage(): UsageState {
    let i = 0,
      o = 0;
    for (const u of this.usageBySession.values()) {
      i += u.inputTokens;
      o += u.outputTokens;
    }
    const pct = this.limitLeftPct();
    return pct === undefined
      ? { inputTokens: i, outputTokens: o }
      : { inputTokens: i, outputTokens: o, limitLeftPct: pct };
  }
  /** Grows with every file.changed / conflict.detected, so panels know to reload their list. */
  changeVersion(): number {
    return this.changeBump;
  }
  subscribe(l: Listener): () => void {
    this.listeners.add(l);
    return () => {
      this.listeners.delete(l);
    };
  }
  private emit(): void {
    for (const l of this.listeners) l();
  }

  /** Applies one event. Terminal and other non-agent events are ignored here. */
  apply(e: AgentEvent): void {
    if (e.type === 'agents.snapshot') {
      this.map = new Map(e.payload.agents.map((a) => [a.id, a]));
      this.permMap.clear(); // unanswered requests are re-sent right after a snapshot
      this.lastSeq = e.seq;
      this.stale = false;
      this.emit();
      return;
    }
    if (e.seq <= this.lastSeq) return; // duplicate or old
    if (this.lastSeq > 0 && e.seq > this.lastSeq + 1) this.stale = true;
    this.lastSeq = e.seq;
    switch (e.type) {
      case 'agent.added':
        this.map.set(e.payload.id, e.payload);
        break;
      case 'agent.updated': {
        const cur = this.map.get(e.payload.id);
        if (!cur) {
          this.stale = true;
          return;
        }
        const next: AgentSession = { ...cur };
        for (const [k, v] of Object.entries(e.payload.patch)) {
          // main sends `activity: undefined` to clear it.
          if (v === undefined) delete (next as Record<string, unknown>)[k];
          else (next as Record<string, unknown>)[k] = v;
        }
        this.map.set(cur.id, next);
        break;
      }
      case 'agent.removed':
        this.map.delete(e.payload.id);
        this.usageBySession.delete(e.payload.id); // its old numbers are not the account's
        for (const [k, p] of this.permMap) if (p.sessionId === e.payload.id) this.permMap.delete(k);
        break;
      case 'permission.requested':
        this.permMap.set(e.payload.requestId, e.payload);
        break;
      case 'permission.resolved':
        this.permMap.delete(e.payload.requestId);
        break;
      case 'usage.updated': {
        const key = e.payload.sessionId ?? '*';
        const u: UsageState = { inputTokens: e.payload.inputTokens, outputTokens: e.payload.outputTokens };
        if (e.payload.limitLeftPct !== undefined) u.limitLeftPct = e.payload.limitLeftPct;
        if (e.payload.limits) this.lastLimits = e.payload.limits;
        this.usageBySession.set(key, u);
        break;
      }
      case 'file.changed':
      case 'conflict.detected':
        this.changeBump++;
        break;
      case 'guests.updated':
        this.guestMap = new Map(e.payload.guests.filter((g) => !this.map.has(g.id)).map((g) => [g.id, g]));
        break;
      case 'task.updated':
        this.taskMap.set(e.payload.id, { id: e.payload.id, title: e.payload.title, status: e.payload.status });
        break;
      default:
        return;
    }
    this.emit();
  }

  /** Used by the UI after a successful agent.spawn so the character does not wait for the event. */
  upsert(a: AgentSession): void {
    this.map.set(a.id, a);
    this.emit();
  }
}
