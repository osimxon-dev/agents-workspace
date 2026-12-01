// Job payloads belong in `packages/shared` (CONTRACT §7); these are placeholders for them.
import { z } from 'zod';
import { createChatReplier } from './chat.js';
import { createOrchestrator, editedTasks, type Deps } from './orchestrator/orchestrator.js';
import { createStatusTracker } from './orchestrator/status.js';

const runJob = z.object({ runId: z.string() });
const approveJob = z.object({ runId: z.string(), tasks: editedTasks.optional() });
const chatJob = z.object({ roomId: z.string(), messageId: z.string(), voice: z.boolean().optional() });

export type JobName = 'run.start' | 'run.approve' | 'run.cancel' | 'run.resume' | 'chat.reply';

export function createWorker(deps: Omit<Deps, 'status'>) {
  const status = createStatusTracker(deps.store, deps.logger);
  const orchestrator = createOrchestrator({ ...deps, status });
  const reply = createChatReplier({ ...deps, status });

  async function handle(name: JobName, payload: unknown): Promise<void> {
    switch (name) {
      case 'run.start':
        return orchestrator.start(runJob.parse(payload).runId);
      case 'run.approve': {
        const { runId, tasks } = approveJob.parse(payload);
        return orchestrator.approve(runId, tasks);
      }
      case 'run.cancel':
        return orchestrator.cancel(runJob.parse(payload).runId);
      case 'run.resume':
        return orchestrator.resume(runJob.parse(payload).runId);
      case 'chat.reply':
        return reply(chatJob.parse(payload));
      default:
        throw new Error(`unknown job ${String(name)}`);
    }
  }

  return { handle, shutdown: () => orchestrator.shutdown() };
}
