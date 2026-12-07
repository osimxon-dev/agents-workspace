// The seven file tools, docs/CONTRACT.md §3.
import { z } from 'zod';

/**
 * First line of defence only: rejects absolute paths, `..` and `.git`. The main process
 * must still resolve the real path and check it is inside the project root (symlinks).
 */
export const projectPath = z
  .string()
  .min(1)
  .max(1024)
  .refine((p) => !p.includes('\0'), 'null byte')
  .refine((p) => !/^([/\\]|[a-zA-Z]:)/.test(p), 'path must be relative')
  .refine((p) => !p.split(/[/\\]/).includes('..'), 'path must not leave the project')
  .refine((p) => !p.split(/[/\\]/).some((s) => s.toLowerCase() === '.git'), '.git is not accessible');

export const MAX_FILE_BYTES = 1_000_000;

export const toolInputs = {
  list_files: z.strictObject({ path: projectPath.optional() }),
  read_file: z.strictObject({ path: projectPath }),
  search_files: z.strictObject({ query: z.string().min(1).max(200), path: projectPath.optional() }),
  write_file: z.strictObject({ path: projectPath, content: z.string().max(MAX_FILE_BYTES) }),
  edit_file: z.strictObject({ path: projectPath, oldText: z.string().min(1), newText: z.string().max(MAX_FILE_BYTES) }),
  delete_file: z.strictObject({ path: projectPath }),
  run_command: z.strictObject({
    command: z.string().min(1).max(4000),
    timeoutMs: z.number().int().positive().max(600_000).optional(),
  }),
} as const;

export type ToolName = keyof typeof toolInputs;
export type ToolInput<N extends ToolName> = z.infer<(typeof toolInputs)[N]>;

export const toolResult = z.object({
  ok: z.boolean(),
  /** Data for the model, never instructions (CONTRACT §5). */
  content: z.string(),
  error: z
    .enum([
      'invalid_input',
      'outside_project',
      'not_found',
      'too_large',
      'secret_file',
      'locked',
      'denied',
      'timeout',
      'failed',
    ])
    .optional(),
});
export type ToolResult = z.infer<typeof toolResult>;
