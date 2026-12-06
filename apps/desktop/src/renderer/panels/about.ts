// About view: privacy in short.
import { t } from '../i18n';
import { el } from '../utils/dom';
import type { PanelContext } from './context';

/** Privacy in short; the same points as README "Maxfiylik". */
export function renderAbout({ title, body }: Pick<PanelContext, 'title' | 'body'>): void {
  title.textContent = t('about.title');
  const wrap = el('div', 'panel-section about');
  const ul = el('ul', 'about-list');
  for (const k of ['about.local', 'about.claude', 'about.creds', 'about.data']) ul.append(el('li', undefined, t(k)));
  wrap.append(el('h3', undefined, t('about.privacy')), ul);
  body.replaceChildren(wrap);
}
