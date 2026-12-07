import { describe, expect, it } from 'vitest';
import { runStatus, taskStatus } from '../src/models.js';
import {
  RUN_MOVES,
  TASK_MOVES,
  TERMINAL_RUN,
  TERMINAL_TASK,
  canTransitionRun,
  canTransitionTask,
} from '../src/state.js';

describe('run state machine', () => {
  it('forbids self-transitions for every run status', () => {
    for (const status of runStatus.options) {
      expect(canTransitionRun(status, status), status).toBe(false);
    }
  });

  it('allows pause and resume between running and paused, and summarizing to done', () => {
    expect(canTransitionRun('running', 'paused')).toBe(true);
    expect(canTransitionRun('paused', 'running')).toBe(true);
    expect(canTransitionRun('paused', 'summarizing')).toBe(true);
    expect(canTransitionRun('summarizing', 'done')).toBe(true);
    expect(canTransitionRun('planning', 'done')).toBe(false);
  });

  it('matches TERMINAL_RUN with statuses that have empty move lists', () => {
    const emptyMoveStatuses = runStatus.options.filter((s) => RUN_MOVES[s].length === 0);
    expect(emptyMoveStatuses).toEqual([...TERMINAL_RUN]);
  });
});

describe('task state machine', () => {
  it('forbids self-transitions for every task status', () => {
    for (const status of taskStatus.options) {
      expect(canTransitionTask(status, status), status).toBe(false);
    }
  });

  it('allows reassign (claimed -> proposed) and review rework (review -> running)', () => {
    expect(canTransitionTask('claimed', 'proposed')).toBe(true);
    expect(canTransitionTask('review', 'running')).toBe(true);
    expect(canTransitionTask('proposed', 'done')).toBe(false);
    expect(canTransitionTask('running', 'done')).toBe(false);
  });

  it('matches TERMINAL_TASK with statuses that have empty move lists', () => {
    const emptyMoveStatuses = taskStatus.options.filter((s) => TASK_MOVES[s].length === 0);
    expect(emptyMoveStatuses).toEqual([...TERMINAL_TASK]);
  });
});
