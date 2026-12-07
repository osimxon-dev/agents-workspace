# 08. Terminal Tab

Every worker runs inside a real interactive `claude` terminal (PTY).

## Layout & Switching

- **Wide screens (> 900px):** Chat/Team stays on the left while the right column has **Office | Terminal** tabs.
- **Narrow screens (≤ 900px):** tabs across the top switch between **Chat | Office | Terminal**.
- The **Terminal** tab is disabled until a worker is selected.
- Adding a worker or selecting one from the list or office automatically opens the **Terminal** tab. Click **Office** or **×** in the terminal header to return to the office.

## Colors & Interaction

- Terminals run with `COLORTERM=truecolor` and a 16-color ANSI palette (`xterm.js`). Truecolor and monospace rendering in the packaged AppImage are verified (`docs/reports/terminal-csp.md`).
- You can type directly into the terminal, run `/exit`, or answer prompts directly inside the terminal.

## Startup Prompt Hint (Folder Trust)

When Claude opens a new folder for the first time, it asks **"Do you trust this folder?"** (or shows a theme/login prompt on a fresh profile) before any hook fires.

- If `SessionStart` does not arrive within 8 seconds, AgentLounge shows a banner above the terminal: click the terminal, choose with **`↑`/`↓`**, and press **`Enter`**.
- **Important:** on the folder trust prompt, **"No, exit"** is selected by default — pressing `Enter` immediately closes the worker. Press **`↓`** (Down) first to highlight **"Yes, I trust this folder"**, then press `Enter`.
- _(Note: the folder trust prompt was verified in the packaged AppImage; the clean-HOME first-run theme screen was only checked in unit/release tests.)_
