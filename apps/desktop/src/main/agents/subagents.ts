// Sub-agents a worker starts with its Agent (formerly Task) tool, followed through hooks. Pure: no IO, no timers.
// Why it takes three hooks (docs/reports/subagents.md): SubagentStart/SubagentStop carry `agent_id` and `agent_type` but
// no description, PreToolUse of the Agent call carries the description and `tool_use_id` but no `agent_id`, and a
// background sub-agent's PostToolUse comes right after launch, long before it ends.
import { SUBAGENT_DESCRIPTION_MAX, type SubAgent } from '@agentlounge/shared';

/** Tool names that start a sub-agent (`Task` before Claude Code 2.1, `Agent` since). */
export const SUBAGENT_TOOLS: ReadonlySet<string> = new Set(['Agent', 'Task']);
/** Most sub-agents kept per worker: junk or replayed hooks cannot grow the list without end. */
export const MAX_SUBAGENTS_PER_WORKER = 20;
const MAX_ID = 100;

/** What one hook means for the sub-agent list. Anything malformed is `null`: ignored, never thrown. */
export type SubagentSignal =
  | { kind: 'launch'; toolUseId: string; description: string; agentType?: string }
  | { kind: 'toolDone'; toolUseId: string }
  | { kind: 'start'; agentId: string; agentType?: string }
  | { kind: 'stop'; agentId: string }
  | { kind: 'turnEnd' };

const str = (v: unknown, max = MAX_ID): string | undefined =>
  typeof v === 'string' && v.trim() !== '' && v.length <= max ? v : undefined;

/** One line, at most SUBAGENT_DESCRIPTION_MAX characters including the `…`. */
export function shortDescription(v: unknown): string {
  if (typeof v !== 'string') return '';
  const one = v.replace(/\s+/g, ' ').trim();
  return one.length > SUBAGENT_DESCRIPTION_MAX ? `${one.slice(0, SUBAGENT_DESCRIPTION_MAX - 1)}…` : one;
}

export function subagentSignal(event: string, payload: unknown): SubagentSignal | null {
  if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) return null;
  const p = payload as Record<string, unknown>;
  switch (event) {
    case 'PreToolUse':
    case 'PostToolUse': {
      if (typeof p['tool_name'] !== 'string' || !SUBAGENT_TOOLS.has(p['tool_name'])) return null;
      const toolUseId = str(p['tool_use_id']);
      if (!toolUseId) return null;
      if (event === 'PostToolUse') return { kind: 'toolDone', toolUseId };
      const input = p['tool_input'];
      const i =
        input !== null && typeof input === 'object' && !Array.isArray(input) ? (input as Record<string, unknown>) : {};
      const agentType = str(i['subagent_type']);
      const description = shortDescription(i['description']) || shortDescription(i['prompt']) || (agentType ?? '');
      return { kind: 'launch', toolUseId, description, ...(agentType ? { agentType } : {}) };
    }
    case 'SubagentStart':
    case 'SubagentStop': {
      const agentId = str(p['agent_id']);
      if (!agentId) return null;
      if (event === 'SubagentStop') return { kind: 'stop', agentId };
      const agentType = str(p['agent_type']);
      return { kind: 'start', agentId, ...(agentType ? { agentType } : {}) };
    }
    case 'Stop':
      return { kind: 'turnEnd' };
    default:
      return null;
  }
}

interface Entry {
  sub: SubAgent;
  /** Set by SubagentStart. A bound entry ends only with SubagentStop (or when its worker goes). */
  agentId?: string;
  agentType?: string;
}

/** Sub-agents per worker. `apply` returns true when that worker's list changed (the caller then emits it). */
export class SubagentTracker {
  private readonly byParent = new Map<string, Entry[]>();

  list(parentId: string): SubAgent[] {
    return (this.byParent.get(parentId) ?? []).map((e) => ({ ...e.sub }));
  }

  /** Every worker that has sub-agents now (for a renderer that reloaded). */
  parents(): string[] {
    return [...this.byParent.keys()];
  }

  apply(parentId: string, signal: SubagentSignal | null): boolean {
    if (!signal) return false;
    const list = this.byParent.get(parentId) ?? [];
    let changed = false;
    switch (signal.kind) {
      case 'launch': {
        if (list.some((e) => e.sub.id === signal.toolUseId) || list.length >= MAX_SUBAGENTS_PER_WORKER) break;
        const sub: SubAgent = { id: signal.toolUseId, parentId, description: signal.description, status: 'starting' };
        list.push({ sub, ...(signal.agentType ? { agentType: signal.agentType } : {}) });
        changed = true;
        break;
      }
      case 'start': {
        if (list.some((e) => e.agentId === signal.agentId)) break;
        // No id links the two hooks: take the oldest unbound launch of the same type, else the oldest unbound one.
        const free = list.filter((e) => !e.agentId);
        const e = free.find((x) => signal.agentType !== undefined && x.agentType === signal.agentType) ?? free[0];
        if (e) {
          e.agentId = signal.agentId;
          e.sub.status = 'running';
        } else if (list.length < MAX_SUBAGENTS_PER_WORKER) {
          const id = `agent:${signal.agentId}`.slice(0, MAX_ID);
          const sub: SubAgent = { id, parentId, description: shortDescription(signal.agentType), status: 'running' };
          list.push({ sub, agentId: signal.agentId, ...(signal.agentType ? { agentType: signal.agentType } : {}) });
        } else break;
        changed = true;
        break;
      }
      case 'stop':
        changed = drop(list, (e) => e.agentId === signal.agentId);
        break;
      case 'toolDone':
        // A bound sub-agent may run on in the background after its tool call returned.
        changed = drop(list, (e) => e.sub.id === signal.toolUseId && !e.agentId);
        break;
      case 'turnEnd':
        // The turn is over: an unbound launch never started (refused, failed, or a Claude without SubagentStart).
        changed = drop(list, (e) => !e.agentId);
        break;
    }
    if (list.length > 0) this.byParent.set(parentId, list);
    else this.byParent.delete(parentId);
    return changed;
  }

  /** The worker is gone: so are its sub-agents. True when it had any. */
  clear(parentId: string): boolean {
    return this.byParent.delete(parentId);
  }
}

function drop(list: Entry[], match: (e: Entry) => boolean): boolean {
  const before = list.length;
  for (let i = list.length - 1; i >= 0; i--) if (match(list[i]!)) list.splice(i, 1);
  return list.length !== before;
}
