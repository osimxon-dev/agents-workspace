// The small card that shows what a sub-agent is doing: on hover, or pinned by a click until the next click.
import type { SubAgent } from '@agentlounge/shared';
import { t } from '../i18n';
import type { SubagentHit } from './subagents';

export interface SubagentTip {
  show(hit: SubagentHit, x: number, y: number): void;
  hide(): void;
  destroy(): void;
}

/** Card text: one sub-agent's description, or the list behind "+N". Pure, so it is unit tested. */
export function tipLines(hit: Pick<SubagentHit, 'items' | 'more'>): { title: string; lines: string[] } {
  const line = (s: SubAgent): string => s.description || t('subagent.noDescription');
  if (hit.more) return { title: t('subagent.more', { n: hit.items.length }), lines: hit.items.map(line) };
  return { title: t('subagent.tag'), lines: hit.items.map(line) };
}

export function createSubagentTip(host: HTMLElement): SubagentTip {
  const el = document.createElement('div');
  el.className = 'subagent-tip';
  el.setAttribute('role', 'tooltip');
  el.hidden = true;
  // Styled here (the styles/ parts belong to other views): minimal dark card, amber title, no nesting.
  Object.assign(el.style, {
    position: 'absolute',
    zIndex: '5',
    maxWidth: '280px',
    padding: '6px 8px',
    background: 'var(--color-surface)',
    color: 'var(--color-text)',
    border: '1px solid var(--color-border-strong)',
    borderRadius: 'var(--radius-sm, 4px)',
    font: '12px/1.4 var(--font-ui)',
    pointerEvents: 'none',
    overflowWrap: 'anywhere',
  });
  host.append(el);
  return {
    show(hit, x, y) {
      const { title, lines } = tipLines(hit);
      const head = document.createElement('div');
      head.textContent = title;
      head.style.color = 'var(--color-accent)';
      el.replaceChildren(
        head,
        ...lines.map((l) => {
          const d = document.createElement('div');
          d.textContent = l;
          return d;
        }),
      );
      el.hidden = false;
      const maxX = host.clientWidth - el.offsetWidth - 4;
      el.style.left = `${Math.max(4, Math.min(x + 12, maxX))}px`;
      el.style.top = `${Math.max(4, y - el.offsetHeight - 8)}px`;
    },
    hide() {
      el.hidden = true;
    },
    destroy() {
      el.remove();
    },
  };
}
