// Text view of the office: summary line, and a list that always names every agent and its state (works without the canvas).
import { summarize } from '@teamhouse/world';
import type { AgentSession, GuestSession } from '@teamhouse/shared';
import { STARTUP_PROMPT_TOOL } from '../ipc/startup';
import { getLocale, statusLabel, summaryText, t } from '../i18n';
import { guestRow } from './guests';
import { fillEmpty } from '../utils/emptyState';
import { statusBadge } from './statusBadge';
import { providerBadge, providerName } from './providerBadge';

export interface AgentListView {
  /** Guests (terminal sessions) follow the workers; they are not counted in the summary. */
  render(agents: readonly AgentSession[], selectedId: string | null, guests?: readonly GuestSession[]): void;
}

export function mountAgentList(
  root: HTMLElement,
  onSelect: (id: string) => void,
  onGuest: (id: string) => void = () => {},
): AgentListView {
  const toggle = root.querySelector<HTMLButtonElement>('[data-summary]')!;
  const list = root.querySelector<HTMLUListElement>('[data-list]')!;
  const empty = root.querySelector<HTMLElement>('[data-empty]')!;
  const waiting = root.querySelector<HTMLElement>('[data-waiting]')!;
  let open = true;
  let last: { agents: readonly AgentSession[]; selected: string | null; guests: number } = {
    agents: [],
    selected: null,
    guests: 0,
  };

  toggle.addEventListener('click', () => {
    open = !open;
    apply();
  });

  function apply(): void {
    toggle.setAttribute('aria-expanded', String(open));
    list.hidden = !open;
    empty.hidden = !(open && last.agents.length === 0 && last.guests === 0);
  }

  return {
    render(agents, selectedId, guests = []) {
      last = { agents, selected: selectedId, guests: guests.length };
      const s = summarize(agents);
      toggle.querySelector<HTMLElement>('[data-summary-text]')!.textContent = summaryText(
        getLocale(),
        s.total,
        s.working,
      );
      toggle.setAttribute('aria-label', `${summaryText(getLocale(), s.total, s.working)}. ${t('summary.toggle')}`);
      waiting.hidden = s.waiting === 0;
      waiting.textContent = s.waiting ? t('summary.waiting', { n: s.waiting }) : '';
      fillEmpty(empty, 'office', t('list.empty'));
      const rows = agents.map((a) => {
        const li = document.createElement('li');
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'agent-row';
        b.dataset['status'] = a.status;
        b.setAttribute('aria-pressed', String(a.id === selectedId));
        b.setAttribute('aria-label', `${t('list.select', { name: a.name })}, ${providerName(a.provider)}`);
        const nm = document.createElement('span');
        nm.className = 'agent-name';
        nm.append(a.name, providerBadge(a.provider));
        const role = document.createElement('span');
        role.className = 'agent-role';
        role.textContent = t(`role.${a.role}`) === `role.${a.role}` ? a.role : t(`role.${a.role}`);
        const st = document.createElement('span');
        st.className = 'agent-status';
        st.append(statusBadge(a.status), statusLabel(a.status));
        b.append(nm, role, st);
        const act =
          a.activity?.tool === STARTUP_PROMPT_TOOL ? t('activity.startup') : (a.activity?.target ?? a.activity?.tool);
        if (act) {
          const d = document.createElement('span');
          d.className = 'agent-activity';
          d.textContent = act;
          b.append(d);
        }
        b.addEventListener('click', () => onSelect(a.id));
        li.append(b);
        return li;
      });
      const now = new Date();
      list.replaceChildren(...rows, ...guests.map((g) => guestRow(g, onGuest, now)));
      apply();
    },
  };
}
