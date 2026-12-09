// One dialog, three views: permissions, changes, system check. Everything the user decides here lives in one place, not in the chat.
// This file is the shell (which view is open, the dialog itself); each view keeps its own state in its own file.
import type { AgentEvent } from '@agentlounge/shared';
import type { Bridge } from '../ipc/bridge';
import type { AgentStore } from '../state/store';
import { t } from '../i18n';
import type { PanelContext, PanelKind } from './context';
import { createPermissionsView } from './permissions';
import { createChangesView } from './changes';
import { createTimelineView } from './timeline';
import { createDoctorView } from './doctor';
import { createHistoryView } from './history';
import { renderAbout } from './about';
import { renderGuest } from './guest';

export type { PanelKind } from './context';

export interface Panels {
  open(kind: PanelKind): void;
  /** Info about one terminal session (guest). Read-only. */
  openGuest(id: string): void;
  close(): void;
  /** Called by main.ts after every store change so an open view stays current. */
  refresh(): void;
  /** Forwards live events to views that track them (e.g. timeline). */
  handleEvent(e: AgentEvent): void;
  relabel(): void;
  current(): PanelKind | null;
}

export function createPanels(
  dlg: HTMLDialogElement,
  bridge: Bridge,
  store: AgentStore,
  nameOf: (id: string) => string,
): Panels {
  const title = dlg.querySelector<HTMLElement>('[data-panel-title]')!;
  const body = dlg.querySelector<HTMLElement>('[data-panel-body]')!;
  const closeBtn = dlg.querySelector<HTMLButtonElement>('[data-panel-close]')!;
  let kind: PanelKind | null = null;
  let guestId = '';
  const ctx: PanelContext = { title, body, bridge, store, nameOf, kind: () => kind, render: () => render() };
  const permissions = createPermissionsView(ctx);
  const changes = createChangesView(ctx);
  const timeline = createTimelineView(ctx);
  const doctor = createDoctorView(ctx);
  const history = createHistoryView(ctx);

  closeBtn.addEventListener('click', () => api.close());
  dlg.addEventListener('close', () => {
    kind = null;
  });
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) api.close();
  });

  function render(): void {
    closeBtn.setAttribute('aria-label', t('panel.close'));
    if (kind === 'permissions') permissions.render();
    else if (kind === 'changes') changes.render();
    else if (kind === 'timeline') timeline.render();
    else if (kind === 'doctor') doctor.render();
    else if (kind === 'history') history.render();
    else if (kind === 'about') renderAbout(ctx);
    else if (kind === 'guest') renderGuest(ctx, guestId);
  }

  const api: Panels = {
    open(k) {
      kind = k;
      dlg.dataset['kind'] = k;
      if (!dlg.open) dlg.showModal();
      if (k === 'changes') changes.open();
      if (k === 'timeline') timeline.open();
      if (k === 'doctor') doctor.open();
      if (k === 'history') history.open();
      render();
    },
    openGuest(id) {
      guestId = id;
      api.open('guest');
    },
    close() {
      if (dlg.open) dlg.close();
      kind = null;
    },
    refresh() {
      if (kind === 'permissions' || kind === 'guest') render();
      if (kind === 'changes') changes.refresh();
    },
    handleEvent(e) {
      timeline.handleEvent(e);
      // a worker came back or ended: the open history list is stale
      if (kind === 'history' && (e.type === 'agent.added' || e.type === 'agent.removed')) history.open();
    },
    relabel() {
      if (kind) render();
    },
    current: () => kind,
  };
  return api;
}
