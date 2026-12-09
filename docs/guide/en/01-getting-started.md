# 01. Getting Started & Installation

TeamHouse is a desktop application that lets you run and supervise multiple real Claude Code (`claude`) workers inside one shared office window.

> **Status:** alpha. Currently only **Linux x86_64 AppImage** packages are built. Windows and macOS builds do not exist yet and have not been tested.

## Requirements

1. **Claude Code installed** (`claude --version` works in your terminal).
2. **Signed in to Claude Code** (`claude auth status` reports `"loggedIn": true`).
3. **Linux x86_64** and roughly 130 MB of disk space.

TeamHouse does not provide a Claude account or API keys: workers run through the official `claude` CLI on your computer.

## Installation (Linux AppImage)

1. Download `TeamHouse-0.1.0-x86_64.AppImage` and `SHA256SUMS` from the releases page (other versions use a different version number).
2. Place both files in the same folder and verify the checksum:
   ```bash
   sha256sum -c SHA256SUMS
   ```
   The output must say `TeamHouse-0.1.0-x86_64.AppImage: OK`.
3. Make the file executable and launch it:
   ```bash
   chmod +x TeamHouse-0.1.0-x86_64.AppImage
   ./TeamHouse-0.1.0-x86_64.AppImage
   ```
   If you see a missing `libfuse.so.2` error:
   ```bash
   ./TeamHouse-0.1.0-x86_64.AppImage --appimage-extract-and-run
   ```

## First-Open Screen ("Welcome")

When a new user opens the app for the first time, the **Welcome** dialog runs system checks and shows three steps:

1. **Claude Code is installed** — if missing, it shows `claude.com/claude-code` and a **Copy the address** button (external links do not navigate the app window; note: clicking the copy button has not been tested inside the packaged app).
2. **Claude Code is signed in** — if not signed in, run `claude` in a terminal to sign in, then click **Check again**.
3. **Choose a project folder** — **Add worker** becomes enabled only once steps 1 and 2 succeed.

If other checks (`hooks`, `node-pty`) fail, a link appears to open the **Check** panel. Closing the dialog (**Later**, `Escape`, or **Add worker**) saves a local flag so it is not shown again. _(Note: the "not signed in" and "all set" welcome states were verified in demo mode and unit tests, not with a real `claude` binary in a clean-HOME AppImage run.)_

## Privacy & Data Location

Open Menu (**⋯**) → **About** to view the privacy summary:

- TeamHouse itself sends nothing to any server (telemetry, auto-updates, and Chromium spellcheck dictionary downloads are disabled).
- Because workers run through official Claude Code, your prompts, chat messages, and files workers read are sent to Anthropic.
- All local state stays on your computer in `~/.config/@teamhouse/desktop/` (`teamhouse.db`, `logs/teamhouse.log`).
- The app was formerly called **AgentLounge** (and before that **Olam**); an existing `~/.config/@agentlounge/desktop/` (or `@olam/desktop/`) profile is automatically copied on first launch while keeping the old folder intact.
