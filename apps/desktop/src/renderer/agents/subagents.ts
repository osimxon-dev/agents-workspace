// Sub-agents (Agent tool) of each worker, kept in step with `subagents.updated`. Pure: no DOM, so it is unit tested.
import type { AgentEvent, SubAgent } from '@agentlounge/shared';

/** At most this many small characters stand next to a worker; the rest are counted in a "+N" tag. */
export const SUBAGENTS_SHOWN = 4;

export class SubagentBoard {
  private byParent = new Map<string, SubAgent[]>();

  /** Returns true when something changed (the office then repaints). */
  apply(e: AgentEvent): boolean {
    switch (e.type) {
      case 'subagents.updated':
        if (e.payload.subagents.length > 0) this.byParent.set(e.payload.parentId, e.payload.subagents);
        else if (!this.byParent.delete(e.payload.parentId)) return false;
        return true;
      case 'agent.removed':
        return this.byParent.delete(e.payload.id);
      case 'agents.snapshot': {
        // Main sends the sub-agents again after a snapshot; workers that are gone take theirs with them.
        const ids = new Set(e.payload.agents.map((a) => a.id));
        let changed = false;
        for (const id of [...this.byParent.keys()]) if (!ids.has(id)) changed = this.byParent.delete(id) || changed;
        return changed;
      }
      default:
        return false;
    }
  }

  of(parentId: string): readonly SubAgent[] {
    return this.byParent.get(parentId) ?? [];
  }

  all(): ReadonlyMap<string, readonly SubAgent[]> {
    return this.byParent;
  }
}

/** The first `max` are drawn; `hidden` are the ones behind "+N". */
export function visibleSubagents<T>(list: readonly T[], max = SUBAGENTS_SHOWN): { shown: T[]; hidden: T[] } {
  return { shown: list.slice(0, max), hidden: list.slice(max) };
}

/** Sub-agents for the demo office (`?subagents=none` hides them): one worker with more than four, two with fewer. */
export function demoSubagents(ids: { many: string; one: string; two: string }): SubAgent[][] {
  const mk = (parentId: string, n: number, description: string): SubAgent => ({
    id: `toolu_demo_${parentId.slice(-2)}_${n}`,
    parentId,
    description,
    status: n === 1 ? 'starting' : 'running',
  });
  return [
    [
      mk(ids.many, 1, 'Find every place the old login form is used'),
      mk(ids.many, 2, 'Check the colour contrast of the new buttons'),
      mk(ids.many, 3, 'Write unit tests for the date picker'),
      mk(ids.many, 4, 'Look up how the router handles 404 pages'),
      mk(ids.many, 5, 'List CSS variables that are never used'),
    ],
    [mk(ids.one, 2, 'Explore the database schema and its migrations')],
    [mk(ids.two, 2, 'Review the plan for missing steps'), mk(ids.two, 3, 'Summarise open issues')],
  ];
}
