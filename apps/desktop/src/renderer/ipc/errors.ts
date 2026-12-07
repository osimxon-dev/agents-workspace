// A failed command as one sentence in the user's language. Main sends a `code` (always), and for the failures people
// actually hit a `reason` + `detail` (for example the full path of a missing folder). The English `message` is only
// shown inside the generic per-code text, as a technical hint.
import type { AgentErrorInfo } from '@agentlounge/shared';
import { DICTS, t } from '../i18n';

const CODES = new Set(['validation', 'not_found', 'conflict', 'permission_denied', 'internal']);

export function errorText(e: AgentErrorInfo): string {
  if (e.reason) {
    const key = `err.${e.reason}`;
    const template = DICTS.en[key];
    // A text that needs the detail is only used when main sent it; otherwise fall back to the code.
    if (template && (!template.includes('{detail}') || (e.detail !== undefined && e.detail !== '')))
      return t(key, { detail: e.detail ?? '' });
  }
  return t(CODES.has(e.code) ? `err.code.${e.code}` : 'err.code.other', { msg: e.message });
}
