// Agent list kept in step with main's events. Pure: no DOM, so it is unit tested.
import type { AgentEvent, AgentSession } from '@olam/shared';

export type Listener = () => void;

export class AgentStore {
  private map = new Map<string, AgentSession>();
  private taskMap = new Map<string, { id: string; title: string; status: string }>();
  private listeners = new Set<Listener>();
  private lastSeq = 0;
  /** True once a gap in `seq` was seen: the list may be out of date until the next snapshot. */
  stale = false;

  list(): AgentSession[] { return [...this.map.values()]; }
  get(id: string): AgentSession | undefined { return this.map.get(id); }
  tasks(): { id: string; title: string; status: string }[] { return [...this.taskMap.values()]; }
  subscribe(l: Listener): () => void { this.listeners.add(l); return () => { this.listeners.delete(l); }; }
  private emit(): void { for (const l of this.listeners) l(); }

  /** Applies one event. Terminal and other non-agent events are ignored here. */
  apply(e: AgentEvent): void {
    if (e.type === 'agents.snapshot') {
      this.map = new Map(e.payload.agents.map((a) => [a.id, a]));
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
        if (!cur) { this.stale = true; return; }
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
  upsert(a: AgentSession): void { this.map.set(a.id, a); this.emit(); }
}
