// Status -> what the character does. The only input is the real AgentStatus; nothing here is random or scripted.
import type { AgentStatus } from '@olam/shared';

export type Pose = 'enter' | 'think' | 'type' | 'read' | 'run' | 'wait' | 'rest' | 'leave' | 'alert';
export type Bubble = 'think' | 'permission' | 'question' | 'error' | 'command' | null;

export interface Behavior {
  pose: Pose;
  bubble: Bubble;
  /** Whether the pose has frame animation. Reduced motion freezes it. */
  animated: boolean;
  /** True when the agent is waiting for the user. */
  needsUser: boolean;
  /** True when the agent is doing work (counted in "N working"). */
  working: boolean;
}

const TABLE: Record<AgentStatus, Behavior> = {
  starting: { pose: 'enter', bubble: null, animated: true, needsUser: false, working: false },
  thinking: { pose: 'think', bubble: 'think', animated: true, needsUser: false, working: true },
  typing: { pose: 'type', bubble: null, animated: true, needsUser: false, working: true },
  reading: { pose: 'read', bubble: null, animated: true, needsUser: false, working: true },
  running: { pose: 'run', bubble: 'command', animated: true, needsUser: false, working: true },
  waiting_permission: { pose: 'wait', bubble: 'permission', animated: false, needsUser: true, working: false },
  waiting_input: { pose: 'wait', bubble: 'question', animated: false, needsUser: true, working: false },
  idle: { pose: 'rest', bubble: null, animated: false, needsUser: false, working: false },
  exited: { pose: 'leave', bubble: null, animated: true, needsUser: false, working: false },
  error: { pose: 'alert', bubble: 'error', animated: false, needsUser: true, working: false },
};

export function behaviorFor(status: AgentStatus): Behavior {
  return TABLE[status];
}

/** Statuses where the character is at the door or leaving rather than seated. */
export function isGone(status: AgentStatus): boolean {
  return status === 'exited';
}

export interface Summary { total: number; working: number; waiting: number }
export function summarize(agents: readonly { status: AgentStatus }[]): Summary {
  let working = 0;
  let waiting = 0;
  const live = agents.filter((a) => !isGone(a.status));
  for (const a of live) {
    const b = behaviorFor(a.status);
    if (b.working) working++;
    if (b.needsUser) waiting++;
  }
  return { total: live.length, working, waiting };
}
