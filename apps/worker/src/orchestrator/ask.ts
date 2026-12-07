import { createHash } from 'node:crypto';
import { z } from 'zod';
import type { Bot } from '../domain.js';
import { systemPrompt } from '../prompts.js';
import type { LlmMessage, ToolDef } from '../ports.js';
import { clip, data } from '../safety.js';
import type { RunContext } from './context.js';

export const askInput = z.object({ botId: z.string(), question: z.string().min(1) });

export const askTool: ToolDef = {
  name: 'ask_teammate',
  description:
    'Ask one teammate a question when you cannot proceed without their knowledge. The question and answer appear in the chat.',
  inputSchema: {
    type: 'object',
    properties: { botId: { type: 'string' }, question: { type: 'string' } },
    required: ['botId', 'question'],
    additionalProperties: false,
  },
};

function waitsOn(graph: Map<string, string[]>, from: string, target: string, seen = new Set<string>()): boolean {
  if (from === target) return true;
  seen.add(from);
  return (graph.get(from) ?? []).some((next) => !seen.has(next) && waitsOn(graph, next, target, seen));
}

export interface AskResult {
  text: string;
  isError?: boolean;
}

/** `depth` is the length of the question chain that this question would create. */
export async function askTeammate(
  ctx: RunContext,
  from: Bot,
  toId: string,
  question: string,
  depth: number,
  taskId: string,
  key: string,
): Promise<AskResult> {
  const to = ctx.bots.find((b) => b.id === toId);
  const refuse = (why: string): AskResult => ({ text: `Not asked: ${why}. Continue on your own.`, isError: true });
  if (!to || to.id === from.id) return refuse('there is no such teammate');
  if (depth > ctx.config.limits.maxQuestionDepth) return refuse('the question chain is already at its maximum depth');
  if (waitsOn(ctx.waiting, to.id, from.id)) return refuse(`${to.name} is already waiting on you`);
  if (!ctx.canPost(2)) return refuse('the chat has reached its message limit');

  // A re-run may ask something else at the same step; it must not reuse the old message.
  key = `${key}:${createHash('sha256').update(`${to.id}\n${question}`).digest('hex').slice(0, 12)}`;
  const edges = ctx.waiting.get(from.id) ?? [];
  ctx.waiting.set(from.id, edges);
  edges.push(to.id);
  try {
    const asked = await ctx.status.during(ctx.room.id, from.id, { status: 'talking', targetBotId: to.id, taskId }, () =>
      ctx.postBot({ botId: from.id, kind: 'chat', text: question, key: `${key}:q`, taskId, mentions: [to.id] }),
    );
    const answer = await ctx.status.during(
      ctx.room.id,
      to.id,
      { status: 'talking', targetBotId: from.id, taskId },
      () => answerQuestion(ctx, to, from, asked.text, depth, taskId, key),
    );
    return { text: data(`answer from ${to.name}`, answer) };
  } finally {
    edges.splice(edges.indexOf(to.id), 1);
  }
}

async function answerQuestion(
  ctx: RunContext,
  bot: Bot,
  from: Bot,
  question: string,
  depth: number,
  taskId: string,
  key: string,
): Promise<string> {
  const roster = ctx.bots
    .filter((b) => b.id !== bot.id)
    .map((b) => `${b.id}: ${b.name}, ${b.role}`)
    .join('\n');
  const messages: LlmMessage[] = [
    {
      role: 'user',
      text: `${data('command', ctx.command.text)}\n\nTeammates:\n${data('roster', roster)}\n\n${data(`question from ${from.name}`, question)}`,
    },
  ];
  let text = '';
  for (let turn = 0; turn < 3; turn++) {
    const response = await ctx.llm.complete(
      {
        model: ctx.model(bot),
        system: systemPrompt(bot, 'answer'),
        messages,
        maxTokens: 4000,
        effort: 'low',
        tools: [askTool],
      },
      ctx.signal,
      ctx.meta(bot.id),
    );
    text = response.text;
    if (response.toolCalls.length === 0 || response.stopReason === 'max_tokens') break;
    const results = [];
    for (const [i, call] of response.toolCalls.entries()) {
      const input = askInput.safeParse(call.input);
      const result: AskResult =
        call.name === 'ask_teammate' && input.success
          ? await askTeammate(ctx, bot, input.data.botId, input.data.question, depth + 1, taskId, `${key}:${turn}.${i}`)
          : { text: 'Invalid call.', isError: true };
      results.push({ id: call.id, content: result.text, isError: result.isError ?? false });
    }
    messages.push({ role: 'assistant', raw: response.raw }, { role: 'tool', results });
  }
  const answer = clip(text.trim() || '—', 2000);
  await ctx.postBot({ botId: bot.id, kind: 'chat', text: answer, key: `${key}:a`, taskId, mentions: [from.id] });
  return answer;
}
