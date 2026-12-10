# CLI on Linux, macOS and Windows

Branch `agent/cli-platforms`. Agent: Runtime.

## What was done

- **One profile function.** `packages/shared/src/profile.ts` (`userDataDir`, `appDataDir`, `APP_NAME`), imported by the CLI as `@teamhouse/shared/profile`. It is a subpath export and is not re-exported from the shared index: the renderer imports that index, and `node:path` must not reach the browser bundle. The platform, environment and home are arguments, and each platform uses its own path flavour (`path.posix` / `path.win32`), so every platform is testable from any machine.
- **Env priority kept:** `TEAMHOUSE_USER_DATA`, then `AGENTLOUNGE_USER_DATA`, then `OLAM_USER_DATA` (the CLI used to read only the first one; the app maps the older names through `applyLegacyEnv`).
- **The app is not changed.** Electron decides its own `userData` (`app.getPath('userData')`), so the app cannot call this function. The CLI function mirrors Electron's rule and a test pins `APP_NAME` to `apps/desktop/package.json`. The app's own startup code (apps/desktop) was not touched.
- **Binary:** `apps/cli/scripts/build-sea.mjs` (`pnpm --filter ./apps/cli run build:bin`): esbuild bundle (CJS), `node --experimental-sea-config`, copy of the running `node`, postject injection (macOS: `codesign --remove-signature`, then ad-hoc `codesign --sign -`). Output `apps/cli/dist-sea/teamhouse-<platform>-<arch>[.exe]`. The version is baked in at build time.
- `bin.ts`: no top-level await (CJS), version from a build-time define when present.
- `build` is now an esbuild bundle (`scripts/bundle.mjs`): `tsc` cannot emit a file that imports `packages/shared` TypeScript source. `apps/cli/tsconfig.build.json` is now unused (left in place, not deleted: delete only if you agree).
- New devDependencies of `apps/cli` (approved by the owner): `esbuild@0.28.2`, `postject@1.0.0-alpha.6` (both were already in the lockfile), plus `@teamhouse/shared` (workspace).
- CI: `.github/workflows/cli-binaries.yml` (ubuntu / macos / windows, `release.yml` untouched).

## Profile folders

| Platform | Folder                                                             |
| -------- | ------------------------------------------------------------------ |
| linux    | `$XDG_CONFIG_HOME` or `~/.config`, then `@teamhouse/desktop`       |
| darwin   | `~/Library/Application Support/@teamhouse/desktop`                 |
| win32    | `%APPDATA%\@teamhouse\desktop` (fallback `<home>\AppData\Roaming`) |

## Checked locally (Linux x64, Node 22.23.4)

| Command                                                     | Result                                                                                |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `pnpm lint`                                                 | clean (0 warnings)                                                                    |
| `pnpm format:check`                                         | all files formatted                                                                   |
| `pnpm typecheck`                                            | clean                                                                                 |
| `pnpm test`                                                 | all packages pass; shared 105 (12 new profile tests), cli 44, desktop 747 + 2 skipped |
| `pnpm knip`                                                 | clean                                                                                 |
| `pnpm --filter ./apps/cli run build`                        | `dist/bin.js`, 12.5 KB                                                                |
| `pnpm --filter ./apps/cli run build:bin`                    | `dist-sea/teamhouse-linux-x64`, 124,980,416 bytes (about 119 MiB)                     |
| `dist-sea/teamhouse-linux-x64 --help` / `--version`         | usage text / `0.1.0`                                                                  |
| `TEAMHOUSE_USER_DATA=/nonexistent teamhouse-linux-x64 list` | "TeamHouse is not running", exit 3                                                    |

postject prints `Can't find string offset for section name '.note.100'` warnings on Linux; the binary works regardless.

## NOT tested locally (only in CI, and not run yet)

- macOS and Windows binaries: no such machine here. The macOS `codesign` steps and the Windows build are written from the Node and postject documentation, not run. If the first CI run fails there, the fix is in `build-sea.mjs`.
- The path logic for darwin and win32 **is** covered by unit tests (mocked platform), but not by a real macOS or Windows run.
- `release` attachment (tag `v*`) was not run; it only runs on a tag.
- Only the runner's own architecture is built (`macos-latest` is arm64; no Intel Mac, no Linux arm64, no Windows arm64 binary).
- `teamhouse open` still only knows the Linux app locations (unchanged, see `docs/guide/en/10-cli.md`): on macOS and Windows it needs `TEAMHOUSE_APP`.

## No signing: consequences

Nothing is code-signed or notarized. Windows SmartScreen shows "unknown publisher" on the first run; macOS Gatekeeper blocks a downloaded binary until the user removes the quarantine flag (`xattr -d com.apple.quarantine <file>`) or allows it in System Settings. The ad-hoc signature on macOS is only what Apple Silicon needs to start it. The binary is a full `node` (about 119 MiB). No `npm publish`.
