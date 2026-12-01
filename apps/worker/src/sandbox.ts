import { z } from 'zod';
import type { SandboxRunner } from './ports.js';

const LIMITS = { timeoutMs: 10_000, memoryMb: 256, cpus: 0.5, network: false } as const;

const response = z.object({ stdout: z.string(), stderr: z.string(), exitCode: z.number(), timedOut: z.boolean() });

/**
 * Client for the isolated runner that 09 builds. Code never runs in this process or on
 * this host: without SANDBOX_URL there is no runner and bots are not given run_code.
 */
export function createSandboxRunner(env: NodeJS.ProcessEnv = process.env): SandboxRunner | undefined {
  const url = env.SANDBOX_URL;
  if (!url) return undefined;
  const token = env.SANDBOX_TOKEN;
  return {
    async run(input, signal) {
      const reply = await fetch(new URL('/run', url), {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ ...input, limits: LIMITS }),
        signal: AbortSignal.any([signal, AbortSignal.timeout(LIMITS.timeoutMs + 5000)]),
      });
      if (!reply.ok) throw new Error(`sandbox HTTP ${reply.status}`);
      return response.parse(await reply.json());
    },
  };
}
