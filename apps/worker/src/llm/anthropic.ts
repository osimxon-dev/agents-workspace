import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { LlmError, type LlmProvider, type LlmRequest, type LlmResponse, type Usage } from '../ports.js';

type Beta = Anthropic.Beta.BetaMessage;
type Params = Parameters<Anthropic['beta']['messages']['stream']>[0];

const FALLBACK_MODELS = new Set(['claude-opus-5-5', 'claude-sonnet-5-5']);

function toMessages(request: LlmRequest): Params['messages'] {
  return request.messages.map((m) => {
    if (m.role === 'user') return { role: 'user', content: m.text };
    if (m.role === 'assistant') return { role: 'assistant', content: m.raw as Beta['content'] };
    return {
      role: 'user',
      content: m.results.map((r) => ({
        type: 'tool_result' as const,
        tool_use_id: r.id,
        content: r.content,
        is_error: r.isError ?? false,
      })),
    };
  });
}

export function buildParams(request: LlmRequest): Params {
  const tools: NonNullable<Params['tools']> = (request.tools ?? []).map((t) => ({
    name: t.name,
    description: t.description,
    input_schema: t.inputSchema as Anthropic.Beta.BetaTool.InputSchema,
    eager_input_streaming: true,
  }));
  if (request.webSearch) tools.push({ type: 'web_search_20260209', name: 'web_search', max_uses: 5 });
  return {
    model: request.model,
    max_tokens: request.maxTokens,
    // One breakpoint after the stable block; the top-level one follows the growing history.
    system: request.system.map((text, i) => ({
      type: 'text' as const,
      text,
      ...(i === 0 ? { cache_control: { type: 'ephemeral' as const } } : {}),
    })),
    cache_control: { type: 'ephemeral' },
    messages: toMessages(request),
    ...(tools.length > 0 ? { tools } : {}),
    output_config: {
      effort: request.effort,
      // Schema only: with the helper's parser attached the stream throws on bad JSON,
      // and the orchestrator would lose the chance to ask for a repair.
      ...(request.schema
        ? { format: { type: 'json_schema' as const, schema: zodOutputFormat(request.schema).schema } }
        : {}),
    },
    ...(FALLBACK_MODELS.has(request.model)
      ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const }
      : {}),
  };
}

/** After a fallback the top-level usage covers only the answering attempt; add the others. */
function toUsage(u: Beta['usage'] | undefined): Usage {
  const attempts = (u?.iterations ?? []).filter((i) => i.type === 'message' || i.type === 'fallback_message');
  if (u && attempts.some((i) => i.type === 'fallback_message')) {
    const sum = (read: (i: (typeof attempts)[number]) => number | null) =>
      attempts.reduce((n, i) => n + (read(i) ?? 0), 0);
    return {
      inputTokens: sum((i) => i.input_tokens),
      outputTokens: sum((i) => i.output_tokens),
      cacheReadTokens: sum((i) => i.cache_read_input_tokens),
      cacheWriteTokens: sum((i) => i.cache_creation_input_tokens),
      webSearches: u.server_tool_use?.web_search_requests ?? 0,
    };
  }
  return {
    inputTokens: u?.input_tokens ?? 0,
    outputTokens: u?.output_tokens ?? 0,
    cacheReadTokens: u?.cache_read_input_tokens ?? 0,
    cacheWriteTokens: u?.cache_creation_input_tokens ?? 0,
    webSearches: u?.server_tool_use?.web_search_requests ?? 0,
  };
}

const STOP: Record<string, LlmResponse['stopReason']> = {
  tool_use: 'tool_use',
  max_tokens: 'max_tokens',
  model_context_window_exceeded: 'max_tokens',
  pause_turn: 'pause',
  refusal: 'refusal',
};

export function toResponse(message: Beta): LlmResponse {
  return {
    text: message.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join(''),
    toolCalls: message.content.flatMap((b) =>
      b.type === 'tool_use' ? [{ id: b.id, name: b.name, input: b.input }] : [],
    ),
    stopReason: STOP[message.stop_reason ?? ''] ?? 'end',
    model: message.model,
    usage: toUsage(message.usage),
    raw: message.content,
  };
}

/** Provider messages are not copied into the error: they can echo request content. */
export function toLlmError(error: unknown, partial?: Beta): LlmError {
  const extra = partial ? { usage: toUsage(partial.usage), model: partial.model } : {};
  if (error instanceof Anthropic.APIConnectionError) {
    return new LlmError('network', 'connection failed', { retryable: true, ...extra });
  }
  if (error instanceof Anthropic.APIError) {
    const status = error.status as number | undefined;
    const seconds = Number((error.headers as Headers | undefined)?.get('retry-after'));
    const retryAfter = seconds > 0 ? { retryAfterMs: seconds * 1000 } : {};
    if (status === 429) return new LlmError('rate_limit', 'rate limited', { retryable: true, ...retryAfter, ...extra });
    if (status === 401 || status === 403) return new LlmError('auth', `HTTP ${status}`, extra);
    // A mid-stream error event (overloaded_error) arrives with no status.
    if (status === undefined || status >= 500) {
      return new LlmError('server', `HTTP ${status ?? 'stream'}`, { retryable: true, ...retryAfter, ...extra });
    }
    return new LlmError('bad_request', `HTTP ${status}`, extra);
  }
  // Dropped connection or unparseable streamed tool input.
  return new LlmError('network', 'stream failed', { retryable: true, ...extra });
}

export function createAnthropicProvider(apiKey: string, options: { fetch?: typeof fetch } = {}): LlmProvider {
  // Retries live in the orchestrator, where each attempt is budgeted and cancellable.
  const client = new Anthropic({ apiKey, maxRetries: 0, ...options });
  return {
    async complete(request, signal) {
      const stream = client.beta.messages.stream(buildParams(request), { signal });
      try {
        return toResponse(await stream.finalMessage());
      } catch (error) {
        if (signal.aborted) throw signal.reason;
        throw toLlmError(error, stream.currentMessage);
      }
    },
  };
}
