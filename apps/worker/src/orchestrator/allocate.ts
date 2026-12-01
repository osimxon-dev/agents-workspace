export const MIN_FIT = 0.3;

export interface Bid {
  botId: string;
  taskId: string;
  fit: number;
  reason: string;
}

/**
 * Who gets what is decided here, not by a model: highest fit, then lightest load,
 * then the coordinator's recommendation. With no usable bid the coordinator's
 * recommendation stands, and failing that the coordinator takes the task.
 */
export function allocate(
  tasks: { id: string; recommendedBotId?: string }[],
  bids: Bid[],
  botIds: string[],
  coordinatorId: string,
  initialLoad: ReadonlyMap<string, number> = new Map(),
): Map<string, string> {
  const load = new Map(initialLoad);
  const result = new Map<string, string>();
  for (const task of tasks) {
    const preferred = (id: string) => (id === task.recommendedBotId ? 1 : 0);
    const best = bids
      .filter((b) => b.taskId === task.id && b.fit >= MIN_FIT && botIds.includes(b.botId))
      .sort(
        (a, b) =>
          b.fit - a.fit ||
          (load.get(a.botId) ?? 0) - (load.get(b.botId) ?? 0) ||
          preferred(b.botId) - preferred(a.botId),
      )[0];
    const recommended =
      task.recommendedBotId && botIds.includes(task.recommendedBotId) ? task.recommendedBotId : coordinatorId;
    const owner = best?.botId ?? recommended;
    result.set(task.id, owner);
    load.set(owner, (load.get(owner) ?? 0) + 1);
  }
  return result;
}
