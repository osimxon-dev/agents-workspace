// Scene state: who is in the office, where, and whether they are walking in or out. Pure; no canvas.
import type { AgentSession } from '@agentlounge/shared';
import { isGone } from './behavior.js';
import { assignSlots } from './layout.js';

export const ENTER_MS = 1800;
export const LEAVE_MS = 1400;

export interface Presence {
  agent: AgentSession;
  slot: number;
  enteredAt: number;
  /** Set once the agent is leaving; the entry is dropped after LEAVE_MS. */
  leavingAt?: number;
}

export class Scene {
  private entries = new Map<string, Presence>();

  /** Reconciles with the authoritative list. `now` is a millisecond clock. */
  /** `instant`: agents that are already there (first snapshot) sit at their desks instead of walking in. */
  setAgents(agents: readonly AgentSession[], now: number, instant = false): void {
    const present = agents.filter((a) => !isGone(a.status));
    const prevSlots = new Map([...this.entries].map(([id, e]) => [id, e.slot] as const));
    // Slots of agents already leaving stay reserved until they are gone so nobody walks through them.
    const ids = [
      ...new Set([
        ...present.map((a) => a.id),
        ...[...this.entries].filter(([, e]) => e.leavingAt !== undefined).map(([id]) => id),
      ]),
    ];
    const slots = assignSlots(prevSlots, ids);

    for (const a of present) {
      const existing = this.entries.get(a.id);
      const slot = slots.get(a.id) as number;
      if (existing) {
        existing.agent = a;
        existing.slot = slot;
        if (existing.leavingAt !== undefined) {
          delete existing.leavingAt;
          existing.enteredAt = now;
        }
      } else {
        this.entries.set(a.id, { agent: a, slot, enteredAt: instant ? now - ENTER_MS : now });
      }
    }
    const presentIds = new Set(present.map((a) => a.id));
    const exitedById = new Map(agents.filter((a) => isGone(a.status)).map((a) => [a.id, a] as const));
    for (const [id, e] of this.entries) {
      if (presentIds.has(id)) continue;
      const exited = exitedById.get(id);
      if (exited) e.agent = exited;
      if (e.leavingAt === undefined) e.leavingAt = now;
    }
  }

  /** Drops characters whose walk-out finished. Returns how many were dropped. */
  prune(now: number): number {
    let n = 0;
    for (const [id, e] of this.entries) {
      if (e.leavingAt !== undefined && now - e.leavingAt >= LEAVE_MS) {
        this.entries.delete(id);
        n++;
      }
    }
    return n;
  }

  list(): Presence[] {
    return [...this.entries.values()].sort((a, b) => a.slot - b.slot);
  }
  get(id: string): Presence | undefined {
    return this.entries.get(id);
  }
  maxSlot(): number {
    let m = -1;
    for (const e of this.entries.values()) m = Math.max(m, e.slot);
    return m;
  }
  size(): number {
    return this.entries.size;
  }

  /** 0 = at the door, 1 = seated. While leaving it goes 1 -> 0. */
  progress(p: Presence, now: number): number {
    if (p.leavingAt !== undefined) return Math.max(0, 1 - (now - p.leavingAt) / LEAVE_MS);
    return Math.min(1, (now - p.enteredAt) / ENTER_MS);
  }
}
