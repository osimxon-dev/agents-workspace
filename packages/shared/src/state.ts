// State machines, docs/CONTRACT.md §9.
import type { RunStatus, TaskStatus } from './models.js';

export const RUN_MOVES: Readonly<Record<RunStatus, readonly RunStatus[]>> = {
  planning: ['awaiting_approval', 'running', 'failed', 'cancelled'],
  awaiting_approval: ['running', 'failed', 'cancelled'],
  running: ['summarizing', 'paused', 'failed', 'cancelled'],
  summarizing: ['done', 'paused', 'failed', 'cancelled'],
  paused: ['running', 'summarizing', 'failed', 'cancelled'],
  done: [],
  failed: [],
  cancelled: [],
};

export const TASK_MOVES: Readonly<Record<TaskStatus, readonly TaskStatus[]>> = {
  proposed: ['claimed', 'cancelled', 'blocked'],
  // `claimed -> proposed` is only used to reassign while the run awaits approval.
  claimed: ['running', 'proposed', 'cancelled', 'blocked', 'failed'],
  running: ['review', 'failed', 'cancelled', 'blocked'],
  review: ['done', 'running', 'failed', 'cancelled', 'blocked'],
  done: [],
  failed: [],
  blocked: [],
  cancelled: [],
};

export const canTransitionRun = (from: RunStatus, to: RunStatus): boolean => RUN_MOVES[from].includes(to);
export const canTransitionTask = (from: TaskStatus, to: TaskStatus): boolean => TASK_MOVES[from].includes(to);

export const TERMINAL_RUN: readonly RunStatus[] = ['done', 'failed', 'cancelled'];
export const TERMINAL_TASK: readonly TaskStatus[] = ['done', 'failed', 'blocked', 'cancelled'];
