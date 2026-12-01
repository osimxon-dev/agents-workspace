import { z } from 'zod';

const int = (fallback: number) => z.coerce.number().int().positive().default(fallback);

const schema = z.object({
  MODEL_COORDINATOR: z.string().min(1).default('claude-opus-5-5'),
  MODEL_WORKER: z.string().min(1).default('claude-sonnet-5-5'),
  RUN_MAX_TASKS: int(12),
  RUN_MAX_BOT_MESSAGES: int(40),
  RUN_MAX_QUESTION_DEPTH: int(4),
  RUN_MAX_PARALLEL: int(4),
  RUN_BUDGET_TOKENS: int(200_000),
  RUN_MAX_MINUTES: int(15),
});

export interface Config {
  coordinatorModel: string;
  workerModel: string;
  limits: {
    maxTasks: number;
    maxBotMessages: number;
    maxQuestionDepth: number;
    maxParallel: number;
    budgetTokens: number;
    maxActiveMs: number;
    maxAttempts: number;
    maxToolTurns: number;
    maxRetries: number;
  };
  retryBaseMs: number;
  watchdogMs: number;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  // Empty strings (as in a copied .env.example) mean "use the default".
  const e = schema.parse(Object.fromEntries(Object.entries(env).filter(([, v]) => v !== '')));
  return {
    coordinatorModel: e.MODEL_COORDINATOR,
    workerModel: e.MODEL_WORKER,
    limits: {
      maxTasks: e.RUN_MAX_TASKS,
      maxBotMessages: e.RUN_MAX_BOT_MESSAGES,
      maxQuestionDepth: e.RUN_MAX_QUESTION_DEPTH,
      maxParallel: e.RUN_MAX_PARALLEL,
      budgetTokens: e.RUN_BUDGET_TOKENS,
      maxActiveMs: e.RUN_MAX_MINUTES * 60_000,
      maxAttempts: 3,
      maxToolTurns: 10,
      maxRetries: 3,
    },
    retryBaseMs: 1000,
    watchdogMs: 500,
  };
}
