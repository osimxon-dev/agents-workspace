import { readFileSync } from 'node:fs';
import type { Bot } from './domain.js';

// Bump the folder (v2, ...) instead of editing a released version in place.
export const PROMPT_VERSION = 'v1';

const read = (name: string): string =>
  readFileSync(new URL(`../prompts/${PROMPT_VERSION}/${name}.md`, import.meta.url), 'utf8').trim();

export type Stage = 'plan' | 'bid' | 'task' | 'review' | 'summary' | 'answer' | 'chat' | 'speech';

const base = read('base');
const stages = Object.fromEntries(
  (['plan', 'bid', 'task', 'review', 'summary', 'answer', 'chat', 'speech'] as const).map((s) => [s, read(s)]),
) as Record<Stage, string>;

export const SYSTEM_TEXTS: string[] = [base, ...Object.values(stages)];

/** [stable shared text, per-bot text]. Nothing time- or request-specific goes in either. */
export function systemPrompt(bot: Bot, ...use: Stage[]): string[] {
  return [
    [base, ...use.map((s) => stages[s])].join('\n\n'),
    `Your name: ${bot.name}\nYour role: ${bot.role}\n${bot.instructions}`.trim(),
  ];
}
