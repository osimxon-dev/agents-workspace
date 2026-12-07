// Limits that keep a team of agents from running away: message count, question depth, loops, and the Stop freeze.
// Pure state, no I/O, so it is unit tested with plain numbers.
import type { StoredMessage } from '../store.js';

export const LIMITS = {
  /** Messages written by agents (not the user) since the last user message or plan decision. */
  botMessages: 40,
  /** Agent-to-agent chain: user message = 0, a reply to it = 1, a reply to that = 2 ... */
  questionDepth: 4,
  /** Workers alive at once (7 GB machine). */
  maxWorkers: 3,
  /** Tasks running at once. */
  maxRunning: 3,
  maxTasks: 8,
  /** The same text from the same agent this many times inside the last `window` messages is a loop. */
  repeat: 3,
  window: 20,
  /** This many latest messages, all from agents, strictly alternating between two of them, is a loop. */
  pingPong: 8,
  /** Minimum gap between two nudges to one terminal. */
  nudgeMinMs: 5000,
} as const;

export type NoticeKind = 'message_limit' | 'question_depth' | 'loop' | 'stopped' | 'parallel_wait' | 'plan_problem';
export type PostCheck = { ok: true; depth: number } | { ok: false; kind: NoticeKind; text: string };

const norm = (s: string): string => s.toLowerCase().replace(/\s+/g, ' ').trim();

export class TeamGuard {
  /** After Stop nothing is posted or claimed until the user writes again. */
  frozen = false;
  botPosts = 0;
  private readonly readDepth = new Map<string, number>();

  constructor(private readonly limits: { [K in keyof typeof LIMITS]: number } = LIMITS) {}

  /** The user wrote (or approved a plan): a fresh run. */
  newRun(): void {
    this.frozen = false;
    this.botPosts = 0;
    this.readDepth.clear();
  }

  freeze(): void {
    this.frozen = true;
  }

  /** What this agent has read: its next post is one level deeper than the deepest message it saw. */
  noteRead(sessionId: string, depth: number): void {
    this.readDepth.set(sessionId, depth);
  }

  checkPost(sender: string, text: string, recent: StoredMessage[]): PostCheck {
    if (this.frozen)
      return {
        ok: false,
        kind: 'stopped',
        text: 'The team was stopped by the user. Do not post until the user writes again.',
      };
    if (this.botPosts >= this.limits.botMessages) {
      return {
        ok: false,
        kind: 'message_limit',
        text: `The team reached its limit of ${this.limits.botMessages} agent messages. Stop and wait for the user.`,
      };
    }
    const depth = (this.readDepth.get(sender) ?? 0) + 1;
    if (depth > this.limits.questionDepth) {
      return {
        ok: false,
        kind: 'question_depth',
        text: `Agent-to-agent conversation is limited to ${this.limits.questionDepth} levels. Stop and wait for the user or a task update.`,
      };
    }
    const last = recent.slice(-this.limits.window);
    const same = last.filter((m) => m.from === sender && norm(m.text) === norm(text)).length;
    if (same >= this.limits.repeat - 1)
      return {
        ok: false,
        kind: 'loop',
        text: 'You already posted this same message; repeating it is a loop. Stop and wait.',
      };
    const tail = recent.slice(-this.limits.pingPong);
    if (tail.length === this.limits.pingPong && tail.every((m) => m.from !== 'user')) {
      const [a, b] = [tail[0]!.from, tail[1]!.from];
      const alternating = a !== b && tail.every((m, i) => m.from === (i % 2 === 0 ? a : b));
      if (alternating && (sender === a || sender === b))
        return {
          ok: false,
          kind: 'loop',
          text: 'Two agents have been answering each other in turns without the user or a task change. Stop and wait.',
        };
    }
    return { ok: true, depth };
  }

  /** Call after a post was saved. */
  recordPost(): void {
    this.botPosts += 1;
  }
}
