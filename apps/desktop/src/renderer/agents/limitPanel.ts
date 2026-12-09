// The limit gauges in the top bar, visible on every tab. Each window is a small pixel coffee mug: the coffee is what is
// left, the mark and word next to it say the same thing without colour. Data comes from limitMeters (limits.ts) only.
import { t } from '../i18n';
import { LEVEL_MARK, MUG_CELLS, type LimitMeter } from './limits';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text?: string): HTMLElementTagNameMap[K] {
  const n = document.createElement(tag);
  n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}

function mug(m: LimitMeter): HTMLElement {
  const cup = el('span', 'lim-mug');
  cup.setAttribute('aria-hidden', 'true');
  const body = el('span', 'lim-cup');
  // Rows top to bottom; the lowest `cells` rows hold coffee.
  for (let i = MUG_CELLS - 1; i >= 0; i--) {
    const row = el('span', 'lim-row');
    if (i < m.cells) row.dataset.on = '';
    body.append(row);
  }
  if (m.level === 'unknown') body.append(el('span', 'lim-q', '?'));
  cup.append(el('span', 'lim-steam'), body, el('span', 'lim-handle'));
  return cup;
}

function gauge(m: LimitMeter, index: number): HTMLElement {
  const g = el('div', 'lim');
  g.dataset.level = m.level;
  g.dataset.window = m.id;
  g.tabIndex = 0;
  const tipId = `lim-tip-${index}`;
  if (m.pct === undefined) {
    g.setAttribute('role', 'img');
  } else {
    g.setAttribute('role', 'meter');
    g.setAttribute('aria-valuemin', '0');
    g.setAttribute('aria-valuemax', '100');
    g.setAttribute('aria-valuenow', String(m.pct));
  }
  g.setAttribute('aria-label', `${m.name}: ${m.pct === undefined ? '' : `${m.pct}%, `}${m.levelText}`);
  g.setAttribute('aria-describedby', tipId);

  const text = el('span', 'lim-text');
  text.append(el('span', 'lim-name', m.name));
  const value = el('span', 'lim-value');
  value.append(el('span', 'lim-mark', LEVEL_MARK[m.level]));
  if (m.pct !== undefined) value.append(el('span', 'lim-pct', `${m.pct}%`));
  text.append(value, el('span', 'lim-level', m.levelText));

  const tip = el('span', 'lim-tip', m.tip);
  tip.id = tipId;
  tip.setAttribute('role', 'tooltip');
  g.append(mug(m), text, tip);
  return g;
}

const drawn = new WeakMap<HTMLElement, string>();

/**
 * Draws the gauges into `root`. Only redrawn when what they show changed, so focus, an open tooltip and the pulse are
 * not reset by every paint.
 */
export function renderLimitPanel(root: HTMLElement, meters: LimitMeter[]): void {
  const key = JSON.stringify([t('limit.title'), meters]);
  if (drawn.get(root) === key) return;
  drawn.set(root, key);
  const hadFocus = root.contains(document.activeElement);
  const focusedWindow = hadFocus ? (document.activeElement as HTMLElement).dataset.window : undefined;
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', t('limit.title'));
  root.replaceChildren(...meters.map(gauge));
  if (focusedWindow) root.querySelector<HTMLElement>(`[data-window="${focusedWindow}"]`)?.focus();
}
