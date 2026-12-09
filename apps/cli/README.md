# agentlounge

Terminal control for the [AgentLounge](https://github.com/osimxon-dev/agents-workspace) desktop app. This package is only the control tool: install and start the app first.

```
npx agentlounge list
npx agentlounge add ~/projects/api --name Dilnoza
npx agentlounge send Dilnoza "run the tests"
npx agentlounge status
npx agentlounge open
```

Needs Node 22.18 or newer. No dependencies, no telemetry. Permission requests can only be answered in the app.
Full guide (English and Uzbek): `docs/guide/en/10-cli.md`, `docs/guide/uz/10-cli.md` in the repository. MIT license.
