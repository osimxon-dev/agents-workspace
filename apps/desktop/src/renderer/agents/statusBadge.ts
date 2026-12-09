// The state of a worker as a small coloured pixel icon next to the word (colour is never the only signal).
import type { AgentStatus } from '@agentlounge/shared';
import { pixelArt } from '../utils/pixelArt';

export type StatusTone = 'work' | 'wait' | 'rest' | 'bad' | 'start';

/** Working = amber, waiting for you = pink, resting = blue-grey, error = red, starting = muted. */
export function statusTone(status: AgentStatus): StatusTone {
  switch (status) {
    case 'thinking':
    case 'typing':
    case 'reading':
    case 'running':
      return 'work';
    case 'waiting_permission':
    case 'waiting_input':
      return 'wait';
    case 'error':
      return 'bad';
    case 'starting':
      return 'start';
    case 'idle':
    case 'exited':
      return 'rest';
  }
}

/** 5x5 icons: play, pause, "z", exclamation mark, dot. */
export const STATUS_ICONS: Record<StatusTone, readonly string[]> = {
  work: ['a....', 'aa...', 'aaa..', 'aa...', 'a....'],
  wait: ['aa.aa', 'aa.aa', 'aa.aa', 'aa.aa', 'aa.aa'],
  rest: ['aaaaa', '...a.', '..a..', '.a...', 'aaaaa'],
  bad: ['..a..', '..a..', '..a..', '.....', '..a..'],
  start: ['.....', '.aaa.', '.aaa.', '.aaa.', '.....'],
};

/** The icon, coloured through `currentColor` by the `.status-badge[data-tone]` rules in the stylesheet. */
export function statusBadge(status: AgentStatus): HTMLSpanElement {
  const tone = statusTone(status);
  const badge = document.createElement('span');
  badge.className = 'status-badge';
  badge.dataset['tone'] = tone;
  badge.append(pixelArt(STATUS_ICONS[tone], { a: 'currentColor' }, 2));
  return badge;
}
