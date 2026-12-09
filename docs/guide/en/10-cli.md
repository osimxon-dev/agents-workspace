# Terminal control: `teamhouse`

A small command line tool that controls the running TeamHouse app. It does not start workers by itself: the workers live in the app, the CLI only talks to it.

```
npx teamhouse <command>
```

The package contains only the control tool, not the app. Install the app first (`docs/install.md`).

## Commands

| Command                             | What it does                                                                                          |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `teamhouse list [--json]`           | Workers and their status                                                                              |
| `teamhouse add <folder> [--name N]` | Starts a worker in a folder (the same worker limit as in the app applies)                             |
| `teamhouse send <worker> "<text>"`  | Sends a chat message to one worker. `<worker>` is an id, an id start (4+ characters) or an exact name |
| `teamhouse status [--json]`         | App version, worker counts, number of permission requests waiting                                     |
| `teamhouse open`                    | Starts the app, or brings its window to the front if it is running                                    |

```
$ teamhouse list
ID        NAME     ROLE    STATUS   FOLDER
3f9a1c2e  Mira     worker  working  ~/projects/shop
b71d04aa  Agent 2  worker  idle     ~/projects/shop
2 workers (2 running)

$ teamhouse send Mira "run the tests and tell me what fails"
Sent to Mira (3f9a1c2e).
```

Every message sent this way starts with **`[from CLI]`** in the group chat and for the worker, so it can never pass as your own words.

`open` looks for the app in `TEAMHOUSE_APP` (a path), then in the standard places (Linux: `/opt/TeamHouse/teamhouse`, `~/Applications/TeamHouse*.AppImage`). Only Linux is tested.

## Exit codes

`0` ok, `1` other error, `2` bad arguments (also: folder not found), `3` the app is not running, `4` worker not found or the name matches several, `5` the app refused (worker limit, worker not running, more than 30 requests a minute).

## Safety

- The app listens on `127.0.0.1` only, with a random token that is new on every start. The port and token are in `cli.json` in the app's profile folder (mode 0600 on Linux and macOS; on Windows the file is simply in your user profile). The CLI reads that file; the token is never put on a command line.
- **Permission requests can only be answered in the app window.** The CLI cannot allow or deny anything, and `status` only shows how many requests wait.
- `send` cannot start a plan (no `command` mode). More than 30 `add`/`send` requests a minute are refused.
- Any program running as your user can read `cli.json`, including a worker. It can therefore `add` or `send` too, but not approve anything, and its messages are marked `[from CLI]`. To switch the whole interface off, start the app with `TEAMHOUSE_NO_CLI=1`.
- The app keeps a log of requests (method, route and status only). Message text, folders and the token are never logged.

Only one TeamHouse can run per profile: starting it a second time just brings the first window forward.
