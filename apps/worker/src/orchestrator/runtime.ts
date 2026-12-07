import { z } from 'zod';
import type { Bot, Task } from '../domain.js';
import { moreRoom } from '../llm/metered.js';
import { systemPrompt } from '../prompts.js';
import type { LlmMessage, ToolCall, ToolDef } from '../ports.js';
import { clip, data } from '../safety.js';
import { askInput, askTeammate, askTool } from './ask.js';
import type { RunContext } from './context.js';

export type RuntimeEvent =
  | { type: 'tool'; name: string }
  | { type: 'result'; summary: string }
  | { type: 'blocked'; reason: string }
  | { type: 'gave_up' };

export interface TaskContext {
  run: RunContext;
  bot: Bot;
  dependencies: { title: string; result: string; artifacts: string[] }[];
  feedback?: string | undefined;
}

/** CONTRACT §7. v2 plugs a local agent in behind the same interface. */
export interface BotRuntime {
  execute(task: Task, context: TaskContext, signal: AbortSignal): AsyncIterable<RuntimeEvent>;
}

const MIMES = [
  'text/plain',
  'text/markdown',
  'text/html',
  'text/css',
  'text/javascript',
  'application/json',
  'text/x-python',
  'text/x-typescript',
] as const;

const inputs = {
  write_artifact: z.object({
    name: z.string().regex(/^[\p{L}\p{N}_-][\p{L}\p{N}_ .-]{0,99}$/u),
    mime: z.enum(MIMES),
    content: z.string().max(200_000),
  }),
  read_artifact: z.object({ name: z.string() }),
  ask_teammate: askInput,
  submit_result: z.object({ summary: z.string().min(1) }),
  report_blocked: z.object({ reason: z.string().min(1) }),
  run_code: z.object({ language: z.enum(['python', 'javascript']), code: z.string().max(50_000) }),
};

const object = (properties: Record<string, unknown>) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
const string = { type: 'string' };

const coreTools: ToolDef[] = [
  {
    name: 'write_artifact',
    description: 'Save a deliverable file. Writing the same name again creates a new version.',
    inputSchema: object({ name: string, mime: { type: 'string', enum: [...MIMES] }, content: string }),
  },
  { name: 'read_artifact', description: 'Read a file produced in this run.', inputSchema: object({ name: string }) },
  askTool,
  {
    name: 'submit_result',
    description: 'Finish the task with a short summary of what was produced.',
    inputSchema: object({ summary: string }),
  },
  {
    name: 'report_blocked',
    description: 'Stop because the task cannot be done, and say why.',
    inputSchema: object({ reason: string }),
  },
];

const runCodeTool: ToolDef = {
  name: 'run_code',
  description: 'Run code in a throwaway sandbox without network access. Returns stdout, stderr and the exit code.',
  inputSchema: object({ language: { type: 'string', enum: ['python', 'javascript'] }, code: string }),
};

export class ServerBotRuntime implements BotRuntime {
  async *execute(task: Task, context: TaskContext, signal: AbortSignal): AsyncGenerator<RuntimeEvent> {
    const { run: ctx, bot } = context;
    const sandbox = bot.tools.includes('run_code') ? ctx.sandbox : undefined;
    const tools = sandbox ? [...coreTools, runCodeTool] : coreTools;
    const messages: LlmMessage[] = [{ role: 'user', text: brief(task, context) }];
    let nudged = false;
    let maxTokens = 16_000;

    for (let turn = 0; turn < ctx.config.limits.maxToolTurns; turn++) {
      const response = await ctx.llm.complete(
        {
          model: ctx.model(bot),
          system: systemPrompt(bot, 'task'),
          messages,
          maxTokens,
          effort: 'medium',
          tools,
          webSearch: bot.tools.includes('web_search'),
        },
        signal,
        ctx.meta(bot.id),
      );
      messages.push({ role: 'assistant', raw: response.raw });
      if (response.stopReason === 'pause') continue;
      const cutOff = response.stopReason === 'max_tokens';
      if (cutOff) maxTokens = moreRoom(maxTokens);

      if (response.toolCalls.length === 0) {
        if (cutOff) {
          messages.push({ role: 'user', text: 'Your reply was cut off. Continue, writing less at once.' });
          continue;
        }
        if (nudged && response.text.trim()) {
          yield { type: 'result', summary: response.text.trim() };
          return;
        }
        nudged = true;
        messages.push({ role: 'user', text: 'Finish by calling submit_result, or report_blocked.' });
        continue;
      }

      // A cut-off tool input can still look valid, so none of that turn's calls run.
      if (cutOff) {
        messages.push({
          role: 'tool',
          results: response.toolCalls.map((c) => ({
            id: c.id,
            content: 'The reply was cut off. Send less at once.',
            isError: true,
          })),
        });
        continue;
      }

      const results: { id: string; content: string; isError?: boolean }[] = [];
      let ending: RuntimeEvent | undefined;
      for (const [i, call] of response.toolCalls.entries()) {
        signal.throwIfAborted();
        yield { type: 'tool', name: call.name };
        const done = this.ending(call);
        if (done) {
          ending ??= done;
          results.push({ id: call.id, content: 'ok' });
          continue;
        }
        const key = `task:${task.id}:${task.attempt}:${turn}.${i}`;
        results.push({ id: call.id, ...(await this.useTool(call, task, context, tools, key)) });
      }
      if (ending) {
        yield ending;
        return;
      }
      messages.push({ role: 'tool', results });
    }
    yield { type: 'gave_up' };
  }

  private ending(call: ToolCall): RuntimeEvent | undefined {
    if (call.name === 'submit_result') {
      const input = inputs.submit_result.safeParse(call.input);
      if (input.success) return { type: 'result', summary: input.data.summary };
    }
    if (call.name === 'report_blocked') {
      const input = inputs.report_blocked.safeParse(call.input);
      if (input.success) return { type: 'blocked', reason: input.data.reason };
    }
    return undefined;
  }

  private async useTool(
    call: ToolCall,
    task: Task,
    { run: ctx, bot }: TaskContext,
    tools: ToolDef[],
    key: string,
  ): Promise<{ content: string; isError?: boolean }> {
    const error = (content: string) => ({ content, isError: true });
    if (!tools.some((t) => t.name === call.name)) return error('There is no such tool.');
    const schema = inputs[call.name as keyof typeof inputs];
    const parsed = schema.safeParse(call.input);
    if (!parsed.success) return error(`Invalid input: ${z.prettifyError(parsed.error)}`);

    switch (call.name) {
      case 'write_artifact': {
        const file = parsed.data as z.infer<typeof inputs.write_artifact>;
        ctx.signal.throwIfAborted();
        const saved = await ctx.store.writeArtifact({
          roomId: ctx.room.id,
          runId: ctx.run.id,
          taskId: task.id,
          name: file.name,
          mime: file.mime,
          content: ctx.redact(file.content),
          createdByBotId: bot.id,
        });
        return { content: `Saved ${saved.name} (version ${saved.version}).` };
      }
      case 'read_artifact': {
        const { name } = parsed.data as z.infer<typeof inputs.read_artifact>;
        const found = await ctx.store.readArtifact(ctx.run.id, name);
        return found
          ? { content: data(`artifact ${found.name}`, clip(found.content, 60_000)) }
          : error('No such artifact.');
      }
      case 'ask_teammate': {
        const q = parsed.data as z.infer<typeof inputs.ask_teammate>;
        const answer = await askTeammate(ctx, bot, q.botId, q.question, 1, task.id, key);
        return { content: answer.text, isError: answer.isError ?? false };
      }
      case 'run_code': {
        const input = parsed.data as z.infer<typeof inputs.run_code>;
        try {
          const out = await ctx.sandbox!.run(input, ctx.signal);
          return {
            content: data(
              'sandbox output',
              clip(`exit ${out.exitCode}${out.timedOut ? ' (timed out)' : ''}\n${out.stdout}\n${out.stderr}`, 20_000),
            ),
          };
        } catch (cause) {
          ctx.signal.throwIfAborted();
          ctx.logger.error('sandbox failed', { error: String(cause) });
          return error('The sandbox is unavailable. Do not claim the code was run.');
        }
      }
      default:
        return error('Invalid call.');
    }
  }
}

function brief(task: Task, { run: ctx, bot, dependencies, feedback }: TaskContext): string {
  const parts = [
    `The person's command:\n${data('command', ctx.command.text)}`,
    `Your task:\n${data('task', `${task.title}\n\n${task.brief}`)}`,
    `Acceptance criteria:\n${data('acceptance', task.acceptance)}`,
    `Teammates you can ask:\n${data(
      'roster',
      ctx.bots
        .filter((b) => b.id !== bot.id)
        .map((b) => `${b.id}: ${b.name}, ${b.role}`)
        .join('\n') || 'none',
    )}`,
  ];
  for (const dep of dependencies) {
    const files = dep.artifacts.length > 0 ? `\nFiles: ${dep.artifacts.join(', ')}` : '';
    parts.push(`Result you depend on:\n${data(`result of ${dep.title}`, `${clip(dep.result, 6000)}${files}`)}`);
  }
  if (feedback) parts.push(`Your previous attempt was sent back. Fix this:\n${data('review notes', feedback)}`);
  return parts.join('\n\n');
}
