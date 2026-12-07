// Tabs: Chat | Office | Terminal at <= 900px; Office | Terminal over the right column when wider (chat is always shown there).
// The Terminal tab needs a selected worker.
export type Tab = 'chat' | 'office' | 'terminal';

export interface Tabs {
  setTab(tab: Tab): void;
  /** Marks the current tab and turns the Terminal tab off while no worker is selected. */
  syncTabs(): void;
}

/** Wires the tab buttons. Nothing is drawn until `syncTabs` or `setTab` is called. */
export function setupTabs(app: HTMLElement, selectedId: () => string | null): Tabs {
  for (const b of Array.from(document.querySelectorAll<HTMLButtonElement>('[data-tab-btn]'))) {
    b.addEventListener('click', () => {
      const tab = b.dataset['tabBtn'] as Tab;
      // The terminal of the selected worker stays open behind the Office tab; showing it again refits it (ResizeObserver).
      if (tab !== 'terminal' || selectedId()) setTab(tab);
    });
  }
  function setTab(tab: Tab): void {
    app.dataset['tab'] = tab;
    syncTabs();
  }
  // Wider than 900px the chat is always on screen: a Chat tab chosen on a narrow window becomes Office.
  const wide = matchMedia('(min-width: 901px)');
  wide.addEventListener('change', () => {
    if (wide.matches && app.dataset['tab'] === 'chat') setTab('office');
  });
  function syncTabs(): void {
    if (app.dataset['tab'] === 'terminal' && !selectedId()) app.dataset['tab'] = 'office';
    for (const b of Array.from(document.querySelectorAll<HTMLButtonElement>('[data-tab-btn]'))) {
      b.setAttribute('aria-selected', String(b.dataset['tabBtn'] === app.dataset['tab']));
      if (b.dataset['tabBtn'] === 'terminal') b.disabled = !selectedId();
    }
  }
  return { setTab, syncTabs };
}
