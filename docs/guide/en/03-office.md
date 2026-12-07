# 03. The Office & Character States

The **Office** tab displays all workers together in one shared pixel-art room.

## Graphics & Layout

- The room, furniture, task board, characters, and status bubbles are drawn directly in code using a 32-color palette (`packages/world`). No external image packs or MetroCity sprite sheets are bundled in the app.
- Each character displays a role cue (coordinator pointer stick, hoodie/headset, magnifier).
- The **task board** on the wall shows sticky notes colored according to tasks in the active plan (`task.updated`).
- The **Team** list on the left mirrors every worker, role, status, and current activity in plain text for keyboard and screen-reader accessibility.

## Character Statuses

Statuses come directly from real Claude Code hook events:

| Status (UI)              | Meaning                                             | Office appearance         |
| ------------------------ | --------------------------------------------------- | ------------------------- |
| `starting`               | Session is launching                                | Walks in through the door |
| `thinking`               | Processing prompt or next step after a tool         | Thinking bubble at desk   |
| `typing`                 | Creating or editing a file (`Edit`/`Write`)         | Typing animation at desk  |
| `reading`                | Reading files or searching (`Read`/`Grep`/`Glob`)   | Reading screen            |
| `running a command`      | Running a shell command (`Bash`)                    | Command bubble            |
| `waiting for permission` | Waiting for user approval                           | Permission bubble         |
| `has a question`         | Waiting for input (`idle_prompt` or startup prompt) | Question bubble           |
| `resting`                | Idle after finishing a turn (`Stop`)                | Resting at desk           |
| `left`                   | Process ended or restored from previous session     | Leaving toward door       |
| `error`                  | Error occurred                                      | Alert bubble              |

_(Note: walking and frame animations are implemented and unit-tested, though reports only captured static `?still` demo screenshots rather than observing live motion.)_
