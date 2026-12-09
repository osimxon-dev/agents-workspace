// Every fixed label of the page in the current language. The components relabel their own parts.
import { getLocale, t } from '../i18n';
import { $ } from '../utils/dom';

interface Relabels {
  relabel(): void;
}

export interface LabelParts {
  chat: Relabels;
  addDialog: Relabels;
  panels: Relabels;
  welcome: Relabels;
  term: Relabels;
}

/** Sets the labels, asks each component to relabel, then repaints with `paint`. */
export function applyLabels(
  demo: boolean,
  { chat, addDialog, panels, welcome, term }: LabelParts,
  paint: () => void,
): void {
  document.documentElement.lang = getLocale();
  $('#room-name').textContent = demo ? `${t('app.title')} · ${t('app.demo')}` : t('app.title');
  $('#btn-add').textContent = t('bar.add');
  $('#btn-stop').textContent = t('bar.stop');
  $('#menu-changes').textContent = t('menu.changes');
  $('#menu-timeline').textContent = t('menu.timeline');
  $('#menu-history').textContent = t('menu.history');
  $('#menu-welcome').textContent = t('menu.welcome');
  $('#menu-doctor').textContent = t('menu.doctor');
  $('#menu-about').textContent = t('menu.about');
  $('#btn-menu').setAttribute('aria-label', t('bar.menu'));
  $('#menu-lang-label').textContent = t('bar.language');
  $('#menu-notifications-label').textContent = t('menu.notifications');
  $('#menu-sounds-label').textContent = t('menu.sounds');
  $('#tab-chat').textContent = t('tab.chat');
  $('#tab-office').textContent = t('tab.office');
  $('#tab-terminal').textContent = t('tab.terminal');
  $('#view-office').textContent = t('tab.office');
  $('#view-terminal').textContent = t('tab.terminal');
  chat.relabel();
  $('#stale-note').textContent = t('conn.stale');
  $('#office').setAttribute('aria-label', t('office.label'));
  for (const b of Array.from(document.querySelectorAll<HTMLElement>('[data-lang]')))
    b.setAttribute('aria-pressed', String(b.dataset['lang'] === getLocale()));
  addDialog.relabel();
  panels.relabel();
  welcome.relabel();
  term.relabel();
  paint();
}
