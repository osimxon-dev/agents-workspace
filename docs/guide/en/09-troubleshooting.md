# 09. Troubleshooting (System Check & Logs)

If workers fail to start or behave unexpectedly, open **System check** and check the error log.

## System Check (Doctor)

Open Menu (**⋯**) → **Check**. Six checks are run:

| Check                          | What it verifies                               | If it fails                                                                                            |
| ------------------------------ | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| **Claude installed**           | `claude --version`                             | Install from `claude.com/claude-code` and check `PATH`                                                 |
| **Claude signed in**           | `claude auth status` (`loggedIn`)              | Run `claude` in a regular terminal and sign in                                                         |
| **pnpm installed**             | `pnpm --version`                               | Only needed for building from source; a failure is normal for end users                                |
| **AgentLounge hooks work**     | Local `127.0.0.1` hook probe                   | Restart the app                                                                                        |
| **Terminal module (node-pty)** | Spawns a tiny PTY process                      | Package may be corrupted: re-download the AppImage                                                     |
| **Global hooks**               | Counts hook types in `~/.claude/settings.json` | Click **What is this?** — blocking global hooks can slow workers down; AgentLounge never modifies them |

Expand **Technical detail** under any check to inspect raw diagnostic output.

## Error Log

- Click **Open log** inside the Check panel to reveal `~/.config/@agentlounge/desktop/logs/agentlounge.log` in your file manager. _(Note: opening the external file manager via this button was not automated in tests.)_
- Logs contain short JSON lines with sensitive values masked (`redact`); chat text, file contents, tokens, and emails are never written.

## Common Errors

- **Missing `libfuse2` (`dlopen(): error loading libfuse.so.2`):** run `./AgentLounge-0.1.0-x86_64.AppImage --appimage-extract-and-run` or install `libfuse2` (`libfuse2t64`).
- **Folder not found:** verify the folder exists or use **Choose folder**.
- **At most 3 workers:** memory limit; stop a running worker first.
- **No coordinator / Coordinator not running:** add or resume a **Coordinator** worker before sending a **Make a plan** message.
- **A plan is already active:** approve or finish the current plan before requesting another.
- **`--ozone-platform=wayland is not compatible with Vulkan`:** harmless console warning; the app still runs.
