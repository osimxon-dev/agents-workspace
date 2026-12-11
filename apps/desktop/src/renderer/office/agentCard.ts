// The small card that opens when a worker is clicked: name, state, and buttons that go to their terminal or the chat.
// Also the hover label. Minimal dark card, one amber button, no nesting.
import type { AgentSession } from '@teamhouse/shared';
import { statusLabel, t } from '../i18n';
import { providerBadge, providerName } from '../agents/providerBadge';

export interface CardHandlers {
  onTerminal(id: string): void;
  onChat(id: string): void;
}

export interface AgentCard {
  /** `room` is the room the worker is on a break in, if any. */
  show(a: AgentSession, room: string | null, x: number, y: number): void;
  hover(a: AgentSession | null, room: string | null, x: number, y: number): void;
  hide(): void;
  isOpen(): boolean;
  destroy(): void;
}

const box = (el: HTMLElement, extra: Partial<CSSStyleDeclaration>): void => {
  Object.assign(el.style, {
    position: 'absolute',
    zIndex: '6',
    background: 'var(--color-surface)',
    color: 'var(--color-text)',
    border: '1px solid var(--color-border-strong)',
    borderRadius: 'var(--radius-sm, 4px)',
    font: '12px/1.4 var(--font-ui)',
    ...extra,
  });
};

export function stateText(a: AgentSession, room: string | null): string {
  return room ? `${statusLabel(a.status)} · ${t(`office.room.${room}`)}` : statusLabel(a.status);
}

function place(host: HTMLElement, el: HTMLElement, x: number, y: number): void {
  el.style.left = `${Math.max(4, Math.min(x + 12, host.clientWidth - el.offsetWidth - 4))}px`;
  el.style.top = `${Math.max(4, Math.min(y + 12, host.clientHeight - el.offsetHeight - 4))}px`;
}

export function createAgentCard(host: HTMLElement, h: CardHandlers): AgentCard {
  const tip = document.createElement('div');
  tip.hidden = true;
  tip.setAttribute('role', 'tooltip');
  box(tip, { padding: '3px 6px', pointerEvents: 'none', whiteSpace: 'nowrap' });
  const card = document.createElement('div');
  card.hidden = true;
  card.setAttribute('role', 'dialog');
  box(card, { padding: '8px 10px', minWidth: '180px', maxWidth: '260px' });
  host.append(tip, card);

  const button = (label: string, primary: boolean, run: () => void): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    Object.assign(b.style, {
      minHeight: '32px',
      padding: '0 10px',
      font: 'inherit',
      cursor: 'pointer',
      borderRadius: 'var(--radius-sm, 4px)',
      border: `1px solid ${primary ? 'var(--color-accent)' : 'var(--color-border-strong)'}`,
      background: primary ? 'var(--color-accent)' : 'transparent',
      color: primary ? 'var(--color-on-accent)' : 'var(--color-text)',
    });
    b.addEventListener('click', run);
    return b;
  };

  const api: AgentCard = {
    show(a, room, x, y) {
      tip.hidden = true;
      const name = document.createElement('div');
      name.append(a.name, providerBadge(a.provider));
      name.style.cssText = 'font-weight:600;color:var(--color-accent)';
      const line = (s: string): HTMLElement => {
        const d = document.createElement('div');
        d.textContent = s;
        d.style.color = 'var(--color-text-muted)';
        return d;
      };
      const rows = [name, line(`${a.role} · ${stateText(a, room)}`)];
      const act = a.activity?.target ?? a.activity?.tool;
      if (act) rows.push(line(act));
      const actions = document.createElement('div');
      actions.style.cssText = 'display:flex;gap:6px;margin-top:8px;flex-wrap:wrap';
      actions.append(
        button(t('office.card.terminal'), true, () => {
          api.hide();
          h.onTerminal(a.id);
        }),
        button(t('office.card.chat'), false, () => {
          api.hide();
          h.onChat(a.id);
        }),
        button(t('office.card.close'), false, () => api.hide()),
      );
      card.setAttribute('aria-label', a.name);
      card.replaceChildren(...rows, actions);
      card.hidden = false;
      place(host, card, x, y);
      (actions.firstElementChild as HTMLElement | null)?.focus();
    },
    hover(a, room, x, y) {
      if (!a || !card.hidden) {
        tip.hidden = true;
        return;
      }
      tip.textContent = `${a.name} · ${providerName(a.provider)} · ${stateText(a, room)}`;
      tip.hidden = false;
      place(host, tip, x, y);
    },
    hide() {
      card.hidden = true;
      tip.hidden = true;
    },
    isOpen: () => !card.hidden,
    destroy() {
      tip.remove();
      card.remove();
    },
  };
  return api;
}
