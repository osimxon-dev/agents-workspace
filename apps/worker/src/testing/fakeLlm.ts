// Deterministic LlmProvider for tests: the answer depends only on the request.
import { readFileSync } from 'node:fs';
import type { Bot } from '../domain.js';
import type { LlmProvider, LlmRequest, LlmResponse, ToolCall } from '../ports.js';
import type { Stage } from '../prompts.js';

const marker = (stage: Stage) => readFileSync(new URL(`../../prompts/v1/${stage}.md`, import.meta.url), 'utf8').trim();
const stages = (['plan', 'bid', 'task', 'review', 'summary', 'answer', 'chat'] as const).map(
  (s) => [s, marker(s)] as const,
);

export interface FakeCall {
  stage: Stage;
  bot: Bot;
  request: LlmRequest;
  /** All user text in the request, for finding which task this is. */
  input: string;
}

export type FakeReply = Partial<LlmResponse> | undefined | Promise<Partial<LlmResponse> | undefined>;

let callId = 0;
export const call = (name: string, input: unknown): ToolCall => ({ id: `call_${++callId}`, name, input });
export const tools = (...toolCalls: ToolCall[]): Partial<LlmResponse> => ({ toolCalls, stopReason: 'tool_use' });
export const json = (value: unknown): Partial<LlmResponse> => ({ text: JSON.stringify(value) });
export const hang = () => new Promise<never>(() => {});

export interface PlanSpec {
  key: string;
  title: string;
  dependsOn?: string[];
  botId?: string;
}

export const planReply = (specs: PlanSpec[], defaultBot: string) =>
  json({
    tasks: specs.map((s) => ({
      key: s.key,
      title: s.title,
      brief: `do ${s.title}`,
      acceptance: `${s.title} exists`,
      dependsOn: s.dependsOn ?? [],
      botId: s.botId ?? defaultBot,
    })),
  });

export function createFakeLlm(
  bots: Bot[],
  options: { plan?: PlanSpec[]; script?: (call: FakeCall) => FakeReply } = {},
) {
  const calls: FakeCall[] = [];
  const plan = options.plan ?? [{ key: 't1', title: 'Only task' }];

  function fallback({ stage, input }: FakeCall): Partial<LlmResponse> {
    switch (stage) {
      case 'plan':
        return planReply(plan, bots[0]!.id);
      case 'bid':
        return json({
          bids: [...input.matchAll(/^([0-9a-f-]{36}):/gm)].map((m) => ({ taskId: m[1], fit: 0.5, reason: 'I can.' })),
        });
      case 'task':
        return tools(call('submit_result', { summary: 'done' }));
      case 'review':
        return json({ verdict: 'approve', issues: [] });
      default:
        return { text: 'Fine.' };
    }
  }

  const provider: LlmProvider = {
    async complete(request) {
      const stage = stages.find(([, text]) => request.system[0]!.includes(text))![0];
      const bot = bots.find((b) => request.system[1]!.includes(`Your name: ${b.name}\n`))!;
      const input = request.messages
        .map((m) => (m.role === 'user' ? m.text : m.role === 'tool' ? m.results.map((r) => r.content).join('\n') : ''))
        .join('\n');
      const record = { stage, bot, request: structuredClone({ ...request, schema: undefined }), input };
      calls.push(record);
      const reply = (await options.script?.(record)) ?? fallback(record);
      return {
        text: '',
        toolCalls: [],
        stopReason: 'end',
        model: request.model,
        raw: [],
        usage: { inputTokens: 100, outputTokens: 50, cacheReadTokens: 0, cacheWriteTokens: 0, webSearches: 0 },
        ...reply,
      };
    },
  };

  return { provider, calls, count: (stage: Stage) => calls.filter((c) => c.stage === stage).length };
}
