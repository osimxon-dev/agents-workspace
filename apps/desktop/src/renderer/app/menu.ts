// The ⋯ menu in the header: Changes, Check, About, and the language buttons.
import type { Locale } from '../i18n';
import type { Panels } from '../panels/panels';
import { $ } from '../utils/dom';

/** Wires the menu. `chooseLocale` runs before the menu closes and gives focus back to the ⋯ button. */
export function setupMenu(
  panels: Panels,
  chooseLocale: (l: Locale) => void,
  toggleNotifications?: (enabled: boolean) => void,
  toggleSounds?: (enabled: boolean) => void,
  openWelcome?: () => void,
): void {
  $('#menu-changes').addEventListener('click', () => {
    setMenu(false);
    panels.open('changes');
  });
  $('#menu-timeline').addEventListener('click', () => {
    setMenu(false);
    panels.open('timeline');
  });
  $('#menu-history').addEventListener('click', () => {
    setMenu(false);
    panels.open('history');
  });
  $('#menu-welcome').addEventListener('click', () => {
    setMenu(false);
    openWelcome?.();
  });
  $('#menu-doctor').addEventListener('click', () => {
    setMenu(false);
    panels.open('doctor');
  });
  $('#menu-about').addEventListener('click', () => {
    setMenu(false);
    panels.open('about');
  });
  const menu = $('#menu');
  const menuBtn = $('#btn-menu');
  const setMenu = (open: boolean): void => {
    menu.hidden = !open;
    menuBtn.setAttribute('aria-expanded', String(open));
  };
  menuBtn.addEventListener('click', () => setMenu(menu.hidden));
  for (const b of Array.from(document.querySelectorAll<HTMLElement>('[data-lang]')))
    b.addEventListener('click', () => {
      chooseLocale(b.dataset['lang'] as Locale);
      setMenu(false);
      menuBtn.focus();
    });
  $<HTMLInputElement>('#menu-notifications').addEventListener('change', (e) => {
    toggleNotifications?.((e.currentTarget as HTMLInputElement).checked);
  });
  $<HTMLInputElement>('#menu-sounds').addEventListener('change', (e) => {
    toggleSounds?.((e.currentTarget as HTMLInputElement).checked);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !menu.hidden) {
      setMenu(false);
      menuBtn.focus();
    }
  });
  document.addEventListener('click', (e) => {
    if (!menu.hidden && !(e.target as HTMLElement).closest('.menu-wrap')) setMenu(false);
  });
}
