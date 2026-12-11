// Which AI tool a worker runs (Claude, Codex, Gemini, Antigravity), as a small chip: a coloured square and the tool's
// name, so colour is never the only signal. The colours are the --color-provider-* tokens (packages/tokens).
import type { AgentProvider } from '@teamhouse/shared';
import { t } from '../i18n';

/** Product names, the same in every language. A worker saved before providers existed is a Claude worker. */
const NAMES: Record<AgentProvider, string> = {
  claude: 'Claude',
  codex: 'Codex',
  gemini: 'Gemini',
  agy: 'Antigravity',
};

export function providerName(provider: AgentProvider | undefined): string {
  return NAMES[provider ?? 'claude'];
}

export function providerBadge(provider: AgentProvider | undefined): HTMLSpanElement {
  const p = provider ?? 'claude';
  const chip = document.createElement('span');
  chip.className = 'provider-badge';
  chip.dataset['provider'] = p;
  chip.title = t('provider.runs', { name: NAMES[p] });
  const square = document.createElement('span');
  square.className = 'provider-square';
  square.setAttribute('aria-hidden', 'true');
  chip.append(square, NAMES[p]);
  return chip;
}
