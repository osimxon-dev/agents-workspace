# 04. Group Chat & Plan Card

The left pane (or the **Chat** tab on narrow screens `≤ 900px`) holds the team message history, the active plan card, and the message composer.

## Sending Messages

Choose one of two message types above the text box:

- **Chat (to everyone)** — normal group chat message. Idle workers read unread messages with `team_read` and reply via `team_post`.
- **Make a plan (to the coordinator)** — sends a plan request (`mode: 'command'`) to the Coordinator. Requires a running worker with the **Coordinator** role and no currently active plan.

Press **Send** or `Ctrl+Enter` (`Cmd+Enter` on macOS) to send; plain `Enter` inserts a new line.

## Plan Card

When the Coordinator creates a plan, a **Plan** card appears above the message list:

1. **Plan statuses:** `being drafted` → `waiting for your approval` → `approved` → `done` (or `stopped` / `cancelled`).
2. **Task statuses:** `proposed`, `claimed`, `running`, `in review`, `done`, `failed`, `blocked`, `cancelled`.
3. Workers cannot claim or start tasks while the plan is waiting for approval. Review the task briefs and **Done when** criteria, then click **Approve**.

## Stopping & Guardrails

- The **Stop** button in the top bar stops the currently selected worker (`agent.kill`).
- Backend team guardrails prevent runaway loops: a maximum of **40 agent messages** per user prompt/approval, **4 levels** of agent-to-agent reply depth, repetition and ping-pong loop detection, and at most **3 running tasks** at once.
- _Testing note:_ the chat panel and plan card were verified with demo data and unit tests, and the backend team flow was verified with real `claude` in `smoke:chat` and `smoke:team`. Full end-to-end chat/plan execution with real `claude` through the packaged GUI has not yet been tested.
