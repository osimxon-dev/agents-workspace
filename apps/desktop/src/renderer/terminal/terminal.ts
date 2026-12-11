// Collapsible terminal panel for the selected agent. xterm renders text; no HTML from the session is ever inserted.
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import '@xterm/xterm/css/xterm.css';
import type { AgentEvent, AgentProvider } from '@teamhouse/shared';
import type { Bridge } from '../ipc/bridge';
import { errorText } from '../ipc/errors';
import { t } from '../i18n';
import { providerBadge } from '../agents/providerBadge';
import { terminalTheme } from './theme';

export interface TerminalPanel {
  /** Show the terminal for this agent, or hide the panel for `null`. The title ends with the worker's AI tool. */
  open(id: string | null, title?: string, provider?: AgentProvider): void;
  setTitle(title: string, provider?: AgentProvider): void;
  /** Shows how to answer a question Claude asks in the terminal before it starts (trust, first run). */
  setStartupHint(show: boolean): void;
  relabel(): void;
  handleEvent(e: AgentEvent): void;
  /** Called when the user closes the panel. */
  onClose(cb: () => void): void;
}

export function createTerminalPanel(root: HTMLElement, bridge: Bridge, onLayoutChange: () => void): TerminalPanel {
  const titleEl = root.querySelector<HTMLElement>('[data-term-title]')!;
  const closeBtn = root.querySelector<HTMLButtonElement>('[data-term-close]')!;
  const host = root.querySelector<HTMLElement>('[data-term-host]')!;
  const errEl = root.querySelector<HTMLElement>('[data-term-error]')!;
  const hintEl = root.querySelector<HTMLElement>('[data-term-hint]')!;

  let term: Terminal | null = null;
  let fit: FitAddon | null = null;
  let currentId: string | null = null;
  let pending: string[] | null = null; // events that arrive while replay is loading
  let lastSize = '';

  const colors = (): Record<string, string> => {
    const cs = getComputedStyle(document.documentElement);
    return terminalTheme((n) => cs.getPropertyValue(n));
  };

  const syncSize = (): void => {
    // Hidden (another tab is open): nothing to measure. The ResizeObserver fits again when the tab is shown.
    if (!term || !fit || !currentId || host.clientWidth === 0) return;
    fit.fit();
    const key = `${currentId}:${term.cols}x${term.rows}`;
    if (key === lastSize) return;
    lastSize = key;
    if (term.cols >= 10 && term.rows >= 2)
      void bridge.invoke('terminal.resize', { id: currentId, cols: term.cols, rows: term.rows });
  };

  const ro = new ResizeObserver(() => syncSize());
  ro.observe(host);

  const refreshButtons = (): void => {
    closeBtn.setAttribute('aria-label', t('term.close'));
    hintEl.textContent = t('term.startupHint');
  };

  closeBtn.addEventListener('click', () => {
    panel.open(null);
    onSelectNone();
  });
  let onSelectNone = (): void => {};

  function ensureTerm(): Terminal {
    if (term) return term;
    term = new Terminal({
      fontFamily: getComputedStyle(document.documentElement).getPropertyValue('--font-mono').trim() || 'monospace',
      fontSize: 13,
      cursorBlink: true,
      scrollback: 5000,
      theme: colors(),
      // Screen readers get the live text through xterm's accessibility tree.
      screenReaderMode: false,
    });
    fit = new FitAddon();
    term.loadAddon(fit);
    term.open(host);
    term.onData((data) => {
      if (currentId) void bridge.invoke('terminal.input', { id: currentId, data });
    });
    return term;
  }

  const panel: TerminalPanel = {
    open(id, title, provider) {
      currentId = id;
      lastSize = '';
      errEl.hidden = true;
      hintEl.hidden = true;
      if (!id) {
        root.hidden = true;
        pending = null;
        onLayoutChange();
        return;
      }
      root.hidden = false;
      titleEl.replaceChildren(`${t('term.title')} · ${title ?? ''}`, providerBadge(provider));
      refreshButtons();
      const x = ensureTerm();
      x.reset();
      pending = [];
      onLayoutChange();
      requestAnimationFrame(() => {
        syncSize();
        void bridge.invoke('terminal.replay', { id }).then((r) => {
          if (currentId !== id) return;
          const queued = pending ?? [];
          pending = null;
          if (r.ok) x.write(r.data.data);
          else {
            errEl.hidden = false;
            errEl.textContent = t('term.failed', { msg: errorText(r.error) });
          }
          for (const d of queued) x.write(d);
          x.focus();
        });
      });
    },
    setTitle(title, provider) {
      if (currentId) titleEl.replaceChildren(`${t('term.title')} · ${title}`, providerBadge(provider));
    },
    setStartupHint(show) {
      hintEl.hidden = !show || !currentId;
    },
    relabel() {
      refreshButtons();
    },
    handleEvent(e) {
      if (e.type !== 'terminal.data' || e.payload.id !== currentId || !term) return;
      if (pending) pending.push(e.payload.data);
      else term.write(e.payload.data);
    },
    onClose(cb) {
      onSelectNone = cb;
    },
  };
  return panel;
}
