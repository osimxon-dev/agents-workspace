import '@olam/tokens/tokens.css';
import './style.css';
import { summarize } from '@olam/world';
import type { AgentEvent, AgentSession } from '@olam/shared';
import { getBridge } from './bridge';
import { AgentStore } from './store';
import { detectLocale, getLocale, setLocale, statusLabel, t, type Locale } from './i18n';
import { mountOffice } from './office';
import { mountAgentList } from './agentList';
import { createTerminalPanel } from './terminal';
import { createAddDialog } from './addDialog';

const $ = <T extends HTMLElement>(sel: string): T => document.querySelector<T>(sel)!;

const bridge = getBridge();
const store = new AgentStore();
let selectedId: string | null = null;

const office = mountOffice($<HTMLCanvasElement>('#office'), (id) => select(id));
const list = mountAgentList($('#team'), (id) => select(id));
const term = createTerminalPanel($('#terminal'), bridge, () => { /* canvas follows its container via ResizeObserver */ });
const addDialog = createAddDialog($<HTMLDialogElement>('#add-dialog'), bridge, (a: AgentSession) => { store.upsert(a); select(a.id); });
term.onClose(() => select(null, false));

const live = $('#live');
const announce = (msg: string): void => { live.textContent = msg; };

function select(id: string | null, openTerminal = true): void {
  selectedId = id && store.get(id) ? id : null;
  office.setSelected(selectedId);
  const a = selectedId ? store.get(selectedId) : undefined;
  if (a && openTerminal) term.open(a.id, a.name);
  if (!a && openTerminal) term.open(null);
  paint();
}

function paint(): void {
  const agents = store.list();
  office.setAgents(agents);
  office.setTasks(store.tasks());
  list.render(agents, selectedId);
  const a = selectedId ? store.get(selectedId) : undefined;
  $<HTMLButtonElement>('#btn-stop').hidden = !a;
  if (a) term.setTitle(`${a.name} · ${statusLabel(a.status)}`);
  $('#stale-note').hidden = !store.stale;
  const s = summarize(agents);
  document.title = `Olam · ${s.total}`;
}

function labels(): void {
  document.documentElement.lang = getLocale();
  $('#room-name').textContent = bridge.demo ? `${t('app.title')} · ${t('app.demo')}` : t('app.title');
  $('#btn-add').textContent = t('bar.add');
  $('#btn-stop').textContent = t('bar.stop');
  $('#btn-menu').setAttribute('aria-label', t('bar.menu'));
  $('#menu-lang-label').textContent = t('bar.language');
  $('#tab-chat').textContent = t('tab.chat');
  $('#tab-office').textContent = t('tab.office');
  $('#chat-note').textContent = t('chat.soon');
  $('#stale-note').textContent = t('conn.stale');
  $('#office').setAttribute('aria-label', t('office.label'));
  for (const b of Array.from(document.querySelectorAll<HTMLElement>('[data-lang]'))) b.setAttribute('aria-pressed', String(b.dataset['lang'] === getLocale()));
  addDialog.relabel();
  term.relabel();
  paint();
}

async function chooseLocale(l: Locale, persist: boolean): Promise<void> {
  setLocale(l);
  if (persist) {
    try { localStorage.setItem('olam.locale', l); } catch { /* storage unavailable */ }
    void bridge.invoke('settings.set', { locale: l }); // best effort
  }
  labels();
}

// Header
$('#btn-add').addEventListener('click', () => addDialog.open());
$('#btn-stop').addEventListener('click', () => {
  const id = selectedId;
  if (!id) return;
  void bridge.invoke('agent.kill', { id }).then((r) => {
    if (!r.ok) announce(r.error.message);
  });
});
const menu = $('#menu');
const menuBtn = $('#btn-menu');
const setMenu = (open: boolean): void => { menu.hidden = !open; menuBtn.setAttribute('aria-expanded', String(open)); };
menuBtn.addEventListener('click', () => setMenu(menu.hidden));
for (const b of Array.from(document.querySelectorAll<HTMLElement>('[data-lang]'))) b.addEventListener('click', () => { void chooseLocale(b.dataset['lang'] as Locale, true); setMenu(false); menuBtn.focus(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); menuBtn.focus(); } });
document.addEventListener('click', (e) => { if (!menu.hidden && !(e.target as HTMLElement).closest('.menu-wrap')) setMenu(false); });

// Tabs (<= 900px)
const app = $('#app');
for (const b of Array.from(document.querySelectorAll<HTMLElement>('[data-tab-btn]'))) {
  b.addEventListener('click', () => { app.dataset['tab'] = b.dataset['tabBtn']; syncTabs(); });
}
function syncTabs(): void {
  for (const b of Array.from(document.querySelectorAll<HTMLElement>('[data-tab-btn]'))) b.setAttribute('aria-selected', String(b.dataset['tabBtn'] === app.dataset['tab']));
}

// Events
const statusBefore = new Map<string, string>();
function onEvent(e: AgentEvent): void {
  if (e.type === 'terminal.data') { term.handleEvent(e); return; }
  store.apply(e);
  if (e.type === 'agent.added') announce(t('live.added', { name: e.payload.name }));
  if (e.type === 'agent.removed') announce(t('live.removed', { name: statusBefore.get(e.payload.id) ?? '' }));
  if (e.type === 'agent.updated' && e.payload.patch.status) {
    const a = store.get(e.payload.id);
    if (a) announce(t('live.changed', { name: a.name, status: statusLabel(a.status) }));
  }
  for (const a of store.list()) statusBefore.set(a.id, a.name);
  if (selectedId && !store.get(selectedId)) { selectedId = null; term.open(null); office.setSelected(null); }
  paint();
}

void (async () => {
  let stored: string | null = null;
  try { stored = localStorage.getItem('olam.locale'); } catch { /* storage unavailable */ }
  let locale = detectLocale(stored, navigator.language);
  if (!stored) {
    const s = await bridge.invoke('settings.get', {});
    if (s.ok) locale = s.data.locale;
  }
  setLocale(locale);
  syncTabs();
  labels();
  bridge.onEvent(onEvent);
})();
