// "Who takes what": when the user sends one general message to the whole team and 2+ workers are running, the workers
// split the work among themselves before starting. The rules live here, in plain code, not in a model:
//  - first announced, first served: the server applies claims one at a time, so two workers can never hold the same topic;
//  - a topic that means the same as a taken one is refused (same words, or one contains the other);
//  - every worker gets at most `rounds` looks at the negotiation and every unclaimed worker at most `nudges` extra nudges, then it ends
//    and everybody works (a worker without a topic helps a teammate).
// One worker alone: the protocol never starts.
import type { Locale } from '@agentlounge/shared';

export const TOPIC_LIMITS = { rounds: 2, nudges: 2, minLen: 3, maxLen: 200 } as const;

export interface TopicClaim {
  workerId: string;
  topic: string;
  n: number;
}
export type ClaimResult =
  | { ok: true; claims: TopicClaim[]; allClaimed: boolean }
  | { ok: false; reason: 'inactive' | 'not_participant' | 'invalid' | 'taken'; takenBy?: string; topic?: string };

/** Filler words that say nothing about which part of the job it is. */
const FILLER = new Set([
  'the',
  'and',
  'for',
  'with',
  'build',
  'make',
  'create',
  'add',
  'write',
  'fix',
  'qilish',
  'для',
  'при',
]);
const words = (s: string): string[] =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !FILLER.has(w));

/** Do two topics mean the same job? Same words, one inside the other, or most words shared. */
export function sameTopic(a: string, b: string): boolean {
  const x = words(a);
  const y = words(b);
  if (x.length === 0 || y.length === 0) return a.trim().toLowerCase() === b.trim().toLowerCase();
  const sx = new Set(x);
  const sy = new Set(y);
  const shared = [...sx].filter((w) => sy.has(w)).length;
  if (shared === Math.min(sx.size, sy.size)) return true; // one topic's words are all in the other
  return shared / (sx.size + sy.size - shared) >= 0.6;
}

const LANGUAGE: Record<Locale, string> = { uz: 'Uzbek', en: 'English', ru: 'Russian' };
export const announceText = (locale: Locale, topic: string): string =>
  ({ uz: `Men buni olaman: ${topic}`, en: `I'll take: ${topic}`, ru: `Беру: ${topic}` })[locale];

export function summaryText(locale: Locale, rows: { name: string; topic: string }[]): string {
  const head = { uz: 'Ish bo‘lindi:', en: 'Work split:', ru: 'Работа распределена:' }[locale];
  return [head, ...rows.map((r) => `• ${r.name}: ${r.topic}`)].join('\n');
}

export class TopicBoard {
  private participants: string[] = [];
  private claims: TopicClaim[] = [];
  private views = new Map<string, number>();
  private nudged = new Map<string, number>();
  private counter = 0;
  private summarised = false;

  /** Starts the protocol for these workers. Returns false (and stays off) when fewer than two take part. */
  start(ids: string[]): boolean {
    this.reset();
    if (new Set(ids).size < 2) return false;
    this.participants = [...new Set(ids)];
    return true;
  }
  reset(): void {
    this.participants = [];
    this.claims = [];
    this.views.clear();
    this.nudged.clear();
    this.summarised = false;
  }
  get active(): boolean {
    return this.participants.length >= 2;
  }
  takes(id: string): boolean {
    return this.participants.includes(id);
  }
  list(): TopicClaim[] {
    return [...this.claims];
  }
  claimOf(id: string): TopicClaim | undefined {
    return this.claims.find((c) => c.workerId === id);
  }

  claim(workerId: string, topic: string): ClaimResult {
    if (!this.active) return { ok: false, reason: 'inactive' };
    if (!this.takes(workerId)) return { ok: false, reason: 'not_participant' };
    const t = topic.replace(/\s+/g, ' ').trim();
    if (t.length < TOPIC_LIMITS.minLen || t.length > TOPIC_LIMITS.maxLen) return { ok: false, reason: 'invalid' };
    const clash = this.claims.find((c) => c.workerId !== workerId && sameTopic(c.topic, t));
    if (clash) return { ok: false, reason: 'taken', takenBy: clash.workerId, topic: clash.topic };
    // one topic per worker: a new claim replaces the old one
    this.claims = this.claims.filter((c) => c.workerId !== workerId);
    this.claims.push({ workerId, topic: t, n: (this.counter += 1) });
    return { ok: true, claims: this.list(), allClaimed: this.participants.every((p) => this.claimOf(p)) };
  }

  /** Workers that have no topic yet and may still be nudged (limit per worker). Counts the nudge. */
  toNudge(except: string): string[] {
    const out = this.participants.filter(
      (p) => p !== except && !this.claimOf(p) && (this.nudged.get(p) ?? 0) < TOPIC_LIMITS.nudges,
    );
    for (const p of out) this.nudged.set(p, (this.nudged.get(p) ?? 0) + 1);
    return out;
  }

  /** True once, when everybody has a topic: the moment to show the "who took what" list. */
  takeSummary(): boolean {
    if (this.summarised || !this.participants.every((p) => this.claimOf(p))) return false;
    this.summarised = true;
    return true;
  }

  /** Text added to team_read for a participant, or '' when the protocol is off for it. Each call is one round for that worker. */
  view(id: string, locale: Locale, nameOf: (id: string) => string): string {
    if (!this.active || !this.takes(id)) return '';
    const round = (this.views.get(id) ?? 0) + 1;
    this.views.set(id, round);
    const list = this.claims.map((c) => `- ${nameOf(c.workerId)}: ${c.topic}`);
    const head = `WORK SPLIT (the user gave the whole team one general task; you share it with ${this.participants.length - 1} teammate(s)). Write in ${LANGUAGE[locale]}. Taken so far:`;
    const mine = this.claimOf(id);
    const body = list.length > 0 ? list : ['- (nothing yet)'];
    if (round > TOPIC_LIMITS.rounds)
      return [
        head,
        ...body,
        'The talking is over. Do not discuss further. ' +
          (mine
            ? `Start your own part now: ${mine.topic}.`
            : 'You have no topic: start now on whatever is not taken, or tell one teammate with team_post that you can help them.'),
      ].join('\n');
    return [
      head,
      ...body,
      mine
        ? `You took: ${mine.topic}. Start working on it. If a teammate asks, answer in one short line.`
        : `Round ${round} of ${TOPIC_LIMITS.rounds}. Pick ONE part of the task nobody has taken and call team_claim_topic with a short topic (it posts "I'll take ..." to the team for you). If the server says it is taken, pick another part. If everything is taken, offer help to a teammate in one short team_post.`,
    ].join('\n');
  }
}
