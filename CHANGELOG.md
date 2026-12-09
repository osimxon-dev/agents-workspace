# Changelog

All notable changes to **TeamHouse** (formerly AgentLounge) will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

First release will be `0.1.0` (not tagged yet).

### Changed

- Renamed the project from AgentLounge to TeamHouse: packages `@teamhouse/*`, CLI command `teamhouse`, `TEAMHOUSE_*` environment variables, `productName` and AppImage name `TeamHouse-<version>-x86_64.AppImage`. On first start the profile `~/.config/@agentlounge/desktop` is copied (not moved) to `~/.config/@teamhouse/desktop`; the old folder stays. The app icon is still the old placeholder until the new logo arrives.

### Added

- UI: first-open screen (C3), privacy text (C4), terminal in its own tab (D2) (#38)
- Limit: 5-hour and weekly windows with reset time (#34)
- Pre-launch prompt: folder trust and first-run shown in UI (#31)
- `AGENTS.md` rules for coding agents (#30)
- MIT License added to the project (#27)
- Linux AppImage packaging, install docs, and draft-release workflow (#25)
- UI chat panel, plan approval card, dev CSP check, and i18n (#24)
- UI permissions, changes, limit, doctor, and editor design (#23)
- Runtime reliability (A1–A4) and backend features (B5–B8) (#22)
- Voice V0 report (local STT/TTS options) (#20)
- Runtime G4–G8 team board, limits, Stop, error log, and first-open checks (#17)
- Agent/UI office (#16)
- Agent/runtime core (#11, #15)
- Art stage plan for the UI agent (#13)
- Docs/roadmap (#10)
- Spike: real `claude` session + hooks + Electron/xterm/pty character state (#9)
- Agent/01 desktop (#5)
- `feat(design)`: v2 room mockup with a black, neutral colour theme (#3)

### Changed

- `STATUS.md` documentation updates (#37)
- Cleanup, release test step, and `STATUS.md` update (#33)
- State MIT license in `README.md` and `package.json` (#32)
- Release follow-up: observed test results and install notes (#26)
- QA and cleanup: `STATUS.md`, baseline, and privacy check (#19)
- Next-round plan split into one markdown file per agent (#18)
- UI stages 1–3 and pixel office redraw (#12)
- Agent/01 merge v2 (#7)

### Fixed

- `STATUS.md` fix for duplicate versions (#36)
- Terminal colors: `style-src 'unsafe-inline'` in production CSP (#29)
- Quickfix T1–T6: permission mode, folder picker, clear errors, terminal colors, logs, `0.1.0` (#28)
- `fix(design)`: finish v2 room review package (#4)
- `fix(design)`: finish mockup verification and close failing checks (#2)
- `fix(design)`: rebuild stale mockup strings and correct UI/UX report (#1)

### Removed

- Cleaned up `STATUS.md` and removed old zip archives (#35)
- Removed MetroCity screenshots from the working tree (#21)
