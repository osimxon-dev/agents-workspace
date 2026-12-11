// Job payloads (CONTRACT §7). Shared so every producer and the worker agree on one shape.
import { z } from 'zod';

export const editedTasks = z.array(
  z.object({
    /** An existing task id, or any new string for an added task. */
    id: z.string(),
    title: z.string().min(1).max(200),
    brief: z.string(),
    acceptance: z.string(),
    dependsOn: z.array(z.string()),
    assigneeBotId: z.string(),
  }),
);
export type EditedTasks = z.infer<typeof editedTasks>;

export const runJob = z.object({ runId: z.string() });
export const approveJob = z.object({ runId: z.string(), tasks: editedTasks.optional() });
export const chatJob = z.object({ roomId: z.string(), messageId: z.string(), voice: z.boolean().optional() });

export type JobName = 'run.start' | 'run.approve' | 'run.cancel' | 'run.resume' | 'chat.reply';
