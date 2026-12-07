// Guests: `claude` sessions started in a terminal. AgentLounge only shows them; nothing here can control one.
import type { GuestSession } from '@agentlounge/shared';
import { getLocale, t } from '../i18n';
import { LOCALE_TAG } from './limits';

/** How long ago the transcript was last written: "just now", minutes, then hours. */
export function agoText(iso: string, now: Date = new Date()): string {
  const ms = now.getTime() - new Date(iso).getTime();
  if (Number.isNaN(ms)) return '';
  const min = Math.floor(ms / 60_000);
  if (min < 1) return t('guest.now');
  if (min < 60) return t('guest.minAgo', { n: min });
  return t('guest.hoursAgo', { n: Math.floor(min / 60) });
}

/** Local clock time (24 h) of the last write: a guest is at most minutes old, so the date adds nothing. */
export function clockText(iso: string): string {
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return '';
  return new Intl.DateTimeFormat(LOCALE_TAG[getLocale()], {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(at);
}

/** One row of the team list: name, the "external" tag and last activity. A click opens the info view, nothing else. */
export function guestRow(g: GuestSession, onOpen: (id: string) => void, now: Date = new Date()): HTMLLIElement {
  const li = document.createElement('li');
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'agent-row guest-row';
  b.dataset['guest'] = g.id;
  b.setAttribute('aria-label', t('guest.open', { name: g.name }));
  const name = document.createElement('span');
  name.className = 'agent-name';
  name.textContent = g.name;
  const when = document.createElement('span');
  when.className = 'agent-status';
  when.textContent = agoText(g.lastActiveAt, now);
  const tag = document.createElement('span');
  tag.className = 'agent-role guest-tag';
  tag.textContent = `↗ ${t('guest.tag')}`;
  b.append(name, when, tag);
  b.addEventListener('click', () => onOpen(g.id));
  li.append(b);
  return li;
}
