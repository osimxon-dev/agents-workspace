// Guest view: what AgentLounge knows about a terminal session. Information only: no buttons, no terminal, no chat.
import { t } from '../i18n';
import { el } from '../utils/dom';
import { agoText, clockText } from '../agents/guests';
import type { PanelContext } from './context';

export function renderGuest({ title, body, store }: Pick<PanelContext, 'title' | 'body' | 'store'>, id: string): void {
  const g = store.guest(id);
  title.textContent = g ? g.name : t('guest.title');
  const wrap = el('div', 'panel-section guest-info');
  if (!g) {
    wrap.append(el('p', 'muted', t('guest.gone')));
    body.replaceChildren(wrap);
    return;
  }
  const dl = el('dl', 'guest-facts');
  const rows: [string, string][] = [
    [t('guest.kind'), `↗ ${t('guest.tag')}`],
    [t('guest.name'), g.name],
    [t('guest.folder'), g.projectPath],
    [t('guest.lastActive'), `${agoText(g.lastActiveAt)} · ${clockText(g.lastActiveAt)}`],
  ];
  for (const [k, v] of rows) dl.append(el('dt', undefined, k), el('dd', undefined, v));
  wrap.append(dl, el('p', 'muted', t('guest.note')));
  body.replaceChildren(wrap);
}
