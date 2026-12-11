// Job payload schemas and JobName live in `packages/shared` (CONTRACT §7).
import { approveJob, chatJob, runJob, type JobName } from '@teamhouse/worker-contracts';
import { createChatReplier } from './chat.js';
import { createOrchestrator, type Deps } from './orchestrator/orchestrator.js';
import { createStatusTracker } from './orchestrator/status.js';

export type { JobName };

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
