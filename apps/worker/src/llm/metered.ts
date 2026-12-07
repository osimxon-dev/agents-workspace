import { z } from 'zod';
import type { Config } from '../config.js';
import { costMicros, totalTokens } from '../pricing.js';
import {
  LlmError,
  type BudgetScope,
  type LlmProvider,
  type LlmRequest,
  type LlmResponse,
  type Store,
  type Usage,
} from '../ports.js';

export class BudgetExceeded extends Error {
  constructor() {
    super('budget exceeded');
    this.name = 'BudgetExceeded';
  }
}

export interface CallMeta {
  userId: string;
  roomId: string;
  runId?: string;
  botId: string;
}

export const MAX_OUTPUT_TOKENS = 32_000;
// Search results arrive as input inside the same call: up to 5 searches, a guess per search.
const WEB_SEARCH_ALLOWANCE = 5 * 8_000;

const inputTokens = (r: LlmRequest): number =>
  Math.ceil(JSON.stringify([r.system, r.messages, r.tools ?? []]).length / 3);

/** Deliberately pessimistic: about 3 characters per token, plus everything the call may add. */
export const estimateTokens = (r: LlmRequest): number =>
  inputTokens(r) + r.maxTokens + (r.webSearch ? WEB_SEARCH_ALLOWANCE : 0);

/** Thinking counts against max_tokens, so a cut-off reply needs room, not a repeat. */
export const moreRoom = (maxTokens: number): number => Math.max(maxTokens, Math.min(maxTokens * 2, MAX_OUTPUT_TOKENS));

export function raceAbort<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const onAbort = () => reject(signal.reason);
    if (signal.aborted) onAbort();
    else signal.addEventListener('abort', onAbort, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort));
  });
}

const sleep = (ms: number, signal: AbortSignal) => {
  let timer: NodeJS.Timeout | undefined;
  return raceAbort(new Promise<void>((r) => (timer = setTimeout(r, ms))), signal).finally(() => clearTimeout(timer));
};

/** Every model call goes through here: abort check, budget reservation, bounded retry, usage. */
export function createMeteredLlm(options: {
  store: Store;
  provider: LlmProvider;
  config: Config;
  scope: BudgetScope;
  /** Last check before a request leaves, for stops this process has not heard about yet. */
  beforeCall?: () => Promise<void>;
}) {
  const { store, provider, config, scope, beforeCall } = options;
  let inFlight = 0;
  let released: (() => void)[] = [];

  async function reserve(tokens: number, signal: AbortSignal): Promise<string> {
    for (;;) {
      signal.throwIfAborted();
      const id = await store.reserveBudget(scope, tokens);
      if (id) return id;
      // Estimates held by running calls free up when they settle; only give up when none are left.
      if (inFlight === 0) throw new BudgetExceeded();
      await raceAbort(new Promise<void>((r) => released.push(r)), signal);
    }
  }

  async function once(request: LlmRequest, signal: AbortSignal, meta: CallMeta): Promise<LlmResponse> {
    const reservation = await reserve(estimateTokens(request), signal);
    inFlight++;
    let used: { usage: Usage; model: string } | null = null;
    let sent = false;
    try {
      await beforeCall?.();
      signal.throwIfAborted();
      sent = true;
      const response = await raceAbort(provider.complete(request, signal), signal);
      used = response;
      return response;
    } catch (error) {
      if (error instanceof LlmError && error.options.usage) {
        used = { usage: error.options.usage, model: error.options.model ?? request.model };
      } else if (signal.aborted && sent) {
        // An aborted stream is still billed for its input; charge the estimate of it.
        const input = inputTokens(request);
        used = {
          model: request.model,
          usage: { inputTokens: input, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, webSearches: 0 },
        };
      }
      throw error;
    } finally {
      // Stay in flight until the reservation is settled: a caller that sees inFlight === 0
      // while this reservation is still held would give up on budget that is about to free.
      try {
        await store.settleBudget(
          reservation,
          used && totalTokens(used.usage) > 0
            ? { ...meta, ...used.usage, model: used.model, costMicros: costMicros(used.model, used.usage) }
            : null,
        );
      } finally {
        inFlight--;
        const waiting = released;
        released = [];
        for (const wake of waiting) wake();
      }
    }
  }

  async function complete(request: LlmRequest, signal: AbortSignal, meta: CallMeta): Promise<LlmResponse> {
    for (let attempt = 0; ; attempt++) {
      try {
        const response = await once(request, signal, meta);
        if (response.stopReason === 'refusal') throw new LlmError('refusal', 'refused');
        return response;
      } catch (error) {
        signal.throwIfAborted();
        if (!(error instanceof LlmError) || !error.options.retryable || attempt >= config.limits.maxRetries)
          throw error;
        const backoff = config.retryBaseMs * 2 ** attempt;
        await sleep(Math.min(error.options.retryAfterMs ?? backoff, 60_000), signal);
      }
    }
  }

  /** Structured output, validated here. One repair attempt, then a visible failure. */
  async function json<T>(
    request: LlmRequest,
    schema: z.ZodType<T>,
    signal: AbortSignal,
    meta: CallMeta,
    check: (value: T) => string | undefined = () => undefined,
  ): Promise<T> {
    let messages = request.messages;
    let problem = '';
    let maxTokens = request.maxTokens;
    for (let attempt = 0; attempt < 2; attempt++) {
      const response = await complete({ ...request, schema, messages, maxTokens }, signal, meta);
      if (response.stopReason === 'max_tokens') {
        problem = 'the reply was cut off';
        maxTokens = moreRoom(maxTokens);
        continue;
      }
      try {
        const parsed = schema.safeParse(JSON.parse(response.text));
        if (parsed.success) {
          const issue = check(parsed.data);
          if (!issue) return parsed.data;
          problem = issue;
        } else {
          problem = z.prettifyError(parsed.error);
        }
      } catch {
        problem = 'the reply was not valid JSON';
      }
      messages = [
        ...messages,
        { role: 'assistant', raw: response.raw },
        { role: 'user', text: `That reply cannot be used: ${problem}\nSend the corrected JSON only.` },
      ];
    }
    throw new LlmError('invalid_output', problem);
  }

  return { complete, json };
}

export type MeteredLlm = ReturnType<typeof createMeteredLlm>;
