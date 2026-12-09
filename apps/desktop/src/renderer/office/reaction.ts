// What the office shows when a worker's status changes. Pure: the status is the only input.
import type { AgentStatus } from '@agentlounge/shared';

const WORKING: ReadonlySet<AgentStatus> = new Set(['thinking', 'typing', 'reading', 'running']);

/** 'done' when a turn ends (working -> idle), 'error' when a worker fails, otherwise nothing. */
export function reactionFor(before: AgentStatus | undefined, after: AgentStatus): 'done' | 'error' | null {
  if (before === undefined || before === after) return null;
  if (after === 'error') return 'error';
  return after === 'idle' && WORKING.has(before) ? 'done' : null;
}
