import { z } from 'zod';

export const planSchema = z.object({
  tasks: z.array(
    z.object({
      key: z.string(),
      title: z.string(),
      brief: z.string(),
      acceptance: z.string(),
      dependsOn: z.array(z.string()),
      botId: z.string(),
    }),
  ),
});

export type PlannedTask = z.infer<typeof planSchema>['tasks'][number];

/** Returns why a plan is unacceptable, or undefined. Used for model plans and human edits alike. */
export function planProblem(
  tasks: { key: string; title: string; dependsOn: string[]; botId: string }[],
  botIds: ReadonlySet<string>,
  maxTasks: number,
): string | undefined {
  if (tasks.length === 0) return 'the plan has no tasks';
  if (tasks.length > maxTasks) return `the plan has ${tasks.length} tasks; the maximum is ${maxTasks}`;
  const keys = new Set(tasks.map((t) => t.key));
  if (keys.size !== tasks.length) return 'task keys must be unique';
  for (const task of tasks) {
    if (!task.title.trim()) return `task ${task.key} has no title`;
    if (!botIds.has(task.botId)) return `task ${task.key} names a bot that does not exist`;
    const missing = task.dependsOn.find((d) => !keys.has(d));
    if (missing !== undefined) return `task ${task.key} depends on unknown task ${missing}`;
  }
  const resolved = new Set<string>();
  let progressed = true;
  while (progressed) {
    progressed = false;
    for (const task of tasks) {
      if (!resolved.has(task.key) && task.dependsOn.every((d) => resolved.has(d))) {
        resolved.add(task.key);
        progressed = true;
      }
    }
  }
  return resolved.size === tasks.length ? undefined : 'task dependencies contain a cycle';
}
