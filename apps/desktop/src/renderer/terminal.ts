// Collapsible terminal panel for the selected agent. xterm renders text; no HTML from the session is ever inserted.
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import '@xterm/xterm/css/xterm.css';
import type { AgentEvent } from '@olam/shared';
import type { Bridge } from './bridge';
import { t } from './i18n';

export interface TerminalPanel {
  /** Show the terminal for this agent, or hide the panel for `null`. */
  open(id: string | null, title?: string): void;
  setTitle(title: string): void;
  relabel(): void;
  handleEvent(e: AgentEvent): void;
  /** Called when the user closes the panel. */
  onClose(cb: () => void): void;
}

export function createTerminalPanel(root: HTMLElement, bridge: Bridge, onLayoutChange: () => void): TerminalPanel {
  const titleEl = root.querySelector<HTMLElement>('[data-term-title]')!;
  const toggleBtn = root.querySelector<HTMLButtonElement>('[data-term-toggle]')!;
  const closeBtn = root.querySelector<HTMLButtonElement>('[data-term-close]')!;
  const host = root.querySelector<HTMLElement>('[data-term-host]')!;
  const errEl = root.querySelector<HTMLElement>('[data-term-error]')!;

  let term: Terminal | null = null;
  let fit: FitAddon | null = null;
  let currentId: string | null = null;
  let pending: string[] | null = null; // events that arrive while replay is loading
  let collapsed = false;
  let lastSize = '';

  const colors = (): Record<string, string> => {
    const cs = getComputedStyle(document.documentElement);
    const v = (n: string): string => cs.getPropertyValue(n).trim();
    return { background: v('--color-bg') || '#000000', foreground: v('--color-text') || '#f2f2f2', cursor: v('--color-text') || '#f2f2f2', selectionBackground: v('--color-border-strong') || '#767676' };
  };

  const syncSize = (): void => {
    if (!term || !fit || !currentId || collapsed || host.clientWidth === 0) return;
    fit.fit();
    const key = `${currentId}:${term.cols}x${term.rows}`;
    if (key === lastSize) return;
    lastSize = key;
    if (term.cols >= 10 && term.rows >= 2) void bridge.invoke('terminal.resize', { id: currentId, cols: term.cols, rows: term.rows });
  };

  const ro = new ResizeObserver(() => syncSize());
  ro.observe(host);

  const refreshButtons = (): void => {
    toggleBtn.textContent = collapsed ? '▴' : '▾';
    toggleBtn.setAttribute('aria-expanded', String(!collapsed));
    toggleBtn.setAttribute('aria-label', collapsed ? t('term.expand') : t('term.collapse'));
    closeBtn.setAttribute('aria-label', t('term.close'));
    root.classList.toggle('collapsed', collapsed);
  };

  toggleBtn.addEventListener('click', () => { collapsed = !collapsed; refreshButtons(); onLayoutChange(); queueMicrotask(syncSize); });
  closeBtn.addEventListener('click', () => { panel.open(null); onSelectNone(); });
  let onSelectNone = (): void => {};

  function ensureTerm(): Terminal {
    if (term) return term;
    term = new Terminal({
      fontFamily: getComputedStyle(document.documentElement).getPropertyValue('--font-mono').trim() || 'monospace',
      fontSize: 13, cursorBlink: true, scrollback: 5000, theme: colors(),
      // Screen readers get the live text through xterm's accessibility tree.
      screenReaderMode: false,
    });
    fit = new FitAddon();
    term.loadAddon(fit);
    term.open(host);
    term.onData((data) => { if (currentId) void bridge.invoke('terminal.input', { id: currentId, data }); });
    return term;
  }

  const panel: TerminalPanel = {
    open(id, title) {
      currentId = id;
      lastSize = '';
      errEl.hidden = true;
      if (!id) { root.hidden = true; pending = null; onLayoutChange(); return; }
      root.hidden = false;
      titleEl.textContent = `${t('term.title')} · ${title ?? ''}`;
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
          else { errEl.hidden = false; errEl.textContent = t('term.failed', { msg: r.error.message }); }
          for (const d of queued) x.write(d);
          if (!collapsed) x.focus();
        });
      });
    },
    setTitle(title) { if (currentId) titleEl.textContent = `${t('term.title')} · ${title}`; },
    relabel() { refreshButtons(); },
    handleEvent(e) {
      if (e.type !== 'terminal.data' || e.payload.id !== currentId || !term) return;
      if (pending) pending.push(e.payload.data);
      else term.write(e.payload.data);
    },
    onClose(cb) { onSelectNone = cb; },
  };
  return panel;
}
