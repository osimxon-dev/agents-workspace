# 06. Changes & Revert

AgentLounge tracks files modified by workers using editing tools and lets you revert unwanted edits.

## Viewing Changes

1. Open Menu (**⋯**) → **Changes**.
2. Files are grouped by worker and labeled as **new file** or **edited**.
3. Click **Show diff** to inspect the unified diff against the file state before the worker touched it (binary or very large files may show no diff).

## Important Limitations

- **Edits through Bash are not shown:** AgentLounge only tracks `Edit`, `Write`, `MultiEdit`, and `NotebookEdit`. Changes made via `Bash` (`sed`, `rm`, shell redirection) do not appear here.
- **Git repository required for revert:** if the project folder is not a `git` repository, the list is still visible, but **Revert** and **Revert all** are disabled.
- **File size:** files larger than 5 MB are not backed up before editing and cannot be reverted.

## Reverting & Conflict Protection

- Click **Revert** next to a file or **Revert all** for a worker group.
- The confirmation dialog states clearly what will happen: a newly created file will be deleted, or an edited file will lose/restore the exact number of lines shown.
- If you or another worker edited the file after that worker's last edit, AgentLounge marks it as **Changed since by someone else** and skips it unless you check **Force revert**.

*(Note: reverting a file created with `Write` was verified with real `claude` in `real.test.ts`; `Edit` reverts and GUI confirmation dialogs were verified in unit and demo tests.)*
