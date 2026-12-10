# teamhouse

Terminal control for the [TeamHouse](https://github.com/osimxon-dev/agents-workspace) desktop app. This package is only the control tool: install and start the app first.

```
npx teamhouse list
npx teamhouse add ~/projects/api --name Dilnoza
npx teamhouse send Dilnoza "run the tests"
npx teamhouse status
npx teamhouse open
```

Needs Node 22.18 or newer. No dependencies, no telemetry. Permission requests can only be answered in the app.
Full guide (English and Uzbek): `docs/guide/en/10-cli.md`, `docs/guide/uz/10-cli.md` in the repository. MIT license.

## Standalone binary (no Node needed)

`pnpm --filter ./apps/cli run build:bin` builds `apps/cli/dist-sea/teamhouse-<platform>-<arch>[.exe]` with Node's single executable application feature. It is built on the platform it is for (Linux, macOS, Windows) and is not signed, so macOS and Windows may warn on the first run. The binaries of a release are built by `.github/workflows/cli-binaries.yml`.
