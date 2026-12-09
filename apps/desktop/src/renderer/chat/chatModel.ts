// Chat and plan card rules, kept free of DOM so they are unit tested.
import type { AgentEvent, PlanInfo } from '@agentlounge/shared';

export type ChatMsg = Extract<AgentEvent, { type: 'chat.message' }>['payload'];

/** Adds messages not seen yet (by id). Keeps the order already shown; history and live events can overlap. */
export function mergeMessages(shown: readonly ChatMsg[], incoming: readonly ChatMsg[]): ChatMsg[] {
  const seen = new Set(shown.map((m) => m.id));
  const out = [...shown];
  for (const m of incoming) {
    if (seen.has(m.id)) continue;
    seen.add(m.id);
    out.push(m);
  }
  return out;
}

/** Only a `proposed` plan waits for the user's approval; tasks run only after `plan.approve`. */
export const planCanApprove = (p: PlanInfo): boolean => p.status === 'proposed';

/** Chat mode sends to everyone; command mode asks the coordinator for a plan. */
export type ChatMode = 'chat' | 'command';
export const sendPayload = (text: string, mode: ChatMode): { text: string; mode: ChatMode; to: 'all' } => ({
  text: text.trim(),
  mode,
  to: 'all',
});

/** Formats a chat message body: translates keyed system messages using `translate`, falling back to `text` when absent or unknown. */
export function formatChatMessageText(
  m: Pick<ChatMsg, 'text' | 'key' | 'params'>,
  translate: (key: string, vars?: Record<string, string | number>) => string,
): string {
  if (!m.key) return m.text;
  const translated = translate(m.key, m.params);
  return translated === m.key ? m.text : translated;
}

/** Ids of the messages that were not on screen before: only these play the "arrived" animation. */
export function arrivedIds(shown: ReadonlySet<string>, messages: readonly Pick<ChatMsg, 'id'>[]): Set<string> {
  return new Set(messages.filter((m) => !shown.has(m.id)).map((m) => m.id));
}
