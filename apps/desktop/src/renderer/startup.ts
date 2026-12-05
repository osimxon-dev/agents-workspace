/**
 * Mirror of `STARTUP_PROMPT_TOOL` in @olam/shared: `activity.tool` while Claude asks something in the worker's terminal
 * before it starts (folder trust, first run). Kept here because importing a value from @olam/shared pulls zod into the
 * renderer bundle; test/startup-prompt.test.ts checks the two are equal.
 */
export const STARTUP_PROMPT_TOOL = 'olam:startup';
