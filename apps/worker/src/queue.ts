import { Worker, type ConnectionOptions } from 'bullmq';
import { createWorker, type JobName } from './jobs.js';

/**
 * Separate queues so that a cancel or a chat reply never waits behind long runs.
 * The API (04) must enqueue to the same names.
 */
export const QUEUES = {
  runs: 'agentlounge-runs', // run.start, run.approve, run.resume
  control: 'agentlounge-control', // run.cancel
  chat: 'agentlounge-chat', // chat.reply
} as const;

export function startQueueWorkers(deps: Parameters<typeof createWorker>[0], connection: ConnectionOptions) {
  const worker = createWorker(deps);
  const consumers = (
    [
      [QUEUES.runs, 8],
      [QUEUES.control, 16],
      [QUEUES.chat, 8],
    ] as const
  ).map(([queue, concurrency]) => {
    const consumer = new Worker(queue, (job) => worker.handle(job.name as JobName, job.data), {
      connection,
      concurrency,
    });
    consumer.on('failed', (job, error) => deps.logger.error('job failed', { name: job?.name, error: error.message }));
    consumer.on('error', (error) => deps.logger.error('queue error', { error: error.message }));
    return consumer;
  });

  return {
    async close(): Promise<void> {
      await worker.shutdown();
      await Promise.all(consumers.map((c) => c.close()));
    },
  };
}
