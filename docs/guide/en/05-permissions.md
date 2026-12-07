# 05. Permissions Center

AgentLounge always starts workers in the safe **`default`** permission mode, so Claude asks before risky actions such as writing files or running shell commands (`--dangerously-skip-permissions` and auto-mode are never enabled).

## Responding to Requests

1. When a worker needs approval, a bubble appears over the office and in the left panel (**"N waiting for permission"**).
2. Click the bubble to open the **Permissions** dialog. Each entry shows:
   - the worker name and action type (e.g., `Write`, `Bash`),
   - a short summary of the file or command,
   - **Allow** and **Deny** buttons.
3. If a request says _"This request cannot be answered here. Answer it in the agent's terminal"_, switch to that worker's **Terminal** tab and respond there.

## Timeout (240 Seconds)

If nobody answers within **240 seconds**, AgentLounge stops holding the hook:

- a system line is posted to the chat,
- Claude displays its own prompt in the worker's terminal so you can still answer there.

## Testing Status

- Clicking **Allow** with a real `claude` worker in the packaged AppImage was verified end-to-end (`docs/reports/quickfix.md` T1).
- **Deny** and timeout behavior were verified in unit tests and `real.test.ts` with real `claude`, but have not yet been clicked manually inside the packaged GUI.
