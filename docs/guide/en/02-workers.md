# 02. Adding and Managing Workers

Each worker is an independent `claude` CLI session running inside the project folder you choose.

## Adding a Worker

1. Click **Add worker** in the top bar.
2. **Folder:** type the full path to a project folder or click **Choose folder**. When recent folders exist, a **Recent folders** selector is also shown.
   - _Caution:_ pick a specific project folder, not your entire home directory (`~`).
   - _Untested:_ clicking **Choose folder** to use the native OS/GTK folder dialog has not been tested manually in the packaged AppImage (the button logic and backend `projects.pick` are covered by unit tests).
3. Choose a **Role**:
   - **Coordinator** — handles **Make a plan** requests in the group chat; only the Coordinator can propose plans (`team_task_create`).
   - **Frontend**, **Backend**, **Tests**, **Reviewer**, **Docs** — worker roles.
4. **Name (optional):** leave blank for an automatic name (`Agent 1`, `Agent 2`, ...).
5. **Character:** pick the character style/color shown in the office.
6. Click **Add**.

## Limits & Startup

- At most **3 workers** can run at the same time (memory limit). If you try to add a fourth, AgentLounge asks you to stop one first.
- Adding a worker switches to its **Terminal** tab. If Claude has never seen that folder before, it will prompt **"Yes, I trust this folder"** inside the terminal ([08-terminal.md](08-terminal.md)).

## Stopping & Reopening

- Select a worker and click **Stop** in the top bar to terminate and remove it from the list.
- If you close the app while workers are running and reopen it later, those saved workers reappear in the list with status **left** (`exited`).
- Resuming saved sessions (`agent.resume` / `claude --resume`) is implemented in the backend, though there is currently no separate "Resume" button in the UI worker list.
