import '@agentlounge/tokens/tokens.css';
// The old style.css, cut into contiguous parts: keep this order (later rules override earlier ones).
import '../styles/base.css';
import '../styles/layout.css';
import '../styles/agents.css';
import '../styles/terminal.css';
import '../styles/dialogs.css';
import '../styles/responsive.css';
import '../styles/panels.css';
import '../styles/chat.css';
import '../styles/welcome.css';
import { summarize } from '@agentlounge/world';
import type { AgentEvent, AgentSession } from '@agentlounge/shared';
import { STARTUP_PROMPT_TOOL } from '../ipc/startup';
import { getBridge } from '../ipc/bridge';
import { migrateStorageKeys } from '../legacy/legacy';
import { AgentStore } from '../state/store';
import { detectLocale, getLocale, setLocale, statusLabel, t, type Locale } from '../i18n';
import { mountOffice } from '../office/office';
import { mountAgentList } from '../agents/agentList';
import { createTerminalPanel } from '../terminal/terminal';
import { createAddDialog } from '../dialogs/addDialog';
import { errorText } from '../ipc/errors';
import { createPanels } from '../panels/panels';
import { mountChat } from '../chat/chatView';
import { createWelcome, shouldShowWelcome, WELCOME_FLAG } from '../dialogs/welcome';
import { limitLine } from '../agents/limits';

try { migrateStorageKeys(localStorage); } catch { /* storage unavailable */ } // settings saved under the old name

const $ = <T extends HTMLElement>(sel: string): T => document.querySelector<T>(sel)!;
const app = $('#app');

const bridge = getBridge();
const store = new AgentStore();
let selectedId: string | null = null;

const office = mountOffice($<HTMLCanvasElement>('#office'), (id) => select(id));
const list = mountAgentList($('#team'), (id) => select(id));
const term = createTerminalPanel($('#terminal'), bridge, () => { /* canvas follows its container via ResizeObserver */ });
// A new worker opens in the Terminal tab: Claude may ask about trusting the folder there before it starts.
const addDialog = createAddDialog($<HTMLDialogElement>('#add-dialog'), bridge, (a: AgentSession) => { store.upsert(a); select(a.id); });
term.onClose(() => { select(null, false); setTab('office'); });
const panels = createPanels($<HTMLDialogElement>('#panel'), bridge, store, (id) => store.get(id)?.name ?? id.slice(0, 8));
const setWelcomed = (): void => { try { localStorage.setItem(WELCOME_FLAG, '1'); } catch { /* storage unavailable */ } };
const welcome = createWelcome($<HTMLDialogElement>('#welcome'), bridge, () => addDialog.open(), () => panels.open('doctor'), setWelcomed);

const live = $('#live');
const announce = (msg: string): void => { live.textContent = msg; };
const chat = mountChat($<HTMLElement>('#chat'), bridge, (id) => store.get(id)?.name ?? id.slice(0, 8), announce);

function select(id: string | null, openTerminal = true): void {
  selectedId = id && store.get(id) ? id : null;
  office.setSelected(selectedId);
  const a = selectedId ? store.get(selectedId) : undefined;
  // Show the Terminal tab first: xterm measures its box when it opens, and a hidden box is 0 wide.
  if (a && openTerminal) { setTab('terminal'); term.open(a.id, a.name); }
  if (!a && openTerminal) term.open(null);
  paint();
}

function paint(): void {
  const agents = store.list();
  syncTabs();
  office.setAgents(agents);
  office.setTasks(store.tasks());
  list.render(agents, selectedId);
  const a = selectedId ? store.get(selectedId) : undefined;
  $<HTMLButtonElement>('#btn-stop').hidden = !a;
  if (a) term.setTitle(`${a.name} · ${statusLabel(a.status)}`);
  term.setStartupHint(a?.activity?.tool === STARTUP_PROMPT_TOOL);
  $('#stale-note').hidden = !store.stale;
  const pending = store.permissions().length;
  const bubble = $<HTMLButtonElement>('#perm-bubble');
  bubble.hidden = pending === 0;
  bubble.textContent = pending ? t('perm.bubble', { n: pending }) : '';
  const bubble2 = $<HTMLButtonElement>('#perm-bubble-list');
  bubble2.hidden = pending === 0;
  bubble2.textContent = bubble.textContent;
  const lim = limitLine(store.limits(), store.limitLeftPct());
  $('[data-limit-text]').textContent = lim.text;
  $('[data-limit-hint]').textContent = lim.hint;
  panels.refresh();
  const s = summarize(agents);
  document.title = `AgentLounge · ${s.total}`;
}

function labels(): void {
  document.documentElement.lang = getLocale();
  $('#room-name').textContent = bridge.demo ? `${t('app.title')} · ${t('app.demo')}` : t('app.title');
  $('#btn-add').textContent = t('bar.add');
  $('#btn-stop').textContent = t('bar.stop');
  $('#menu-changes').textContent = t('menu.changes');
  $('#menu-doctor').textContent = t('menu.doctor');
  $('#menu-about').textContent = t('menu.about');
  $('#btn-menu').setAttribute('aria-label', t('bar.menu'));
  $('#menu-lang-label').textContent = t('bar.language');
  $('#tab-chat').textContent = t('tab.chat');
  $('#tab-office').textContent = t('tab.office');
  $('#tab-terminal').textContent = t('tab.terminal');
  $('#view-office').textContent = t('tab.office');
  $('#view-terminal').textContent = t('tab.terminal');
  chat.relabel();
  $('#stale-note').textContent = t('conn.stale');
  $('#office').setAttribute('aria-label', t('office.label'));
  for (const b of Array.from(document.querySelectorAll<HTMLElement>('[data-lang]'))) b.setAttribute('aria-pressed', String(b.dataset['lang'] === getLocale()));
  addDialog.relabel();
  panels.relabel();
  welcome.relabel();
  term.relabel();
  paint();
}

async function chooseLocale(l: Locale, persist: boolean): Promise<void> {
  setLocale(l);
  if (persist) {
    try { localStorage.setItem('agentlounge.locale', l); } catch { /* storage unavailable */ }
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
    if (!r.ok) announce(errorText(r.error));
  });
});
$('#perm-bubble').addEventListener('click', () => panels.open('permissions'));
$('#perm-bubble-list').addEventListener('click', () => panels.open('permissions'));
$('#menu-changes').addEventListener('click', () => { setMenu(false); panels.open('changes'); });
$('#menu-doctor').addEventListener('click', () => { setMenu(false); panels.open('doctor'); });
$('#menu-about').addEventListener('click', () => { setMenu(false); panels.open('about'); });
const menu = $('#menu');
const menuBtn = $('#btn-menu');
const setMenu = (open: boolean): void => { menu.hidden = !open; menuBtn.setAttribute('aria-expanded', String(open)); };
menuBtn.addEventListener('click', () => setMenu(menu.hidden));
for (const b of Array.from(document.querySelectorAll<HTMLElement>('[data-lang]'))) b.addEventListener('click', () => { void chooseLocale(b.dataset['lang'] as Locale, true); setMenu(false); menuBtn.focus(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); menuBtn.focus(); } });
document.addEventListener('click', (e) => { if (!menu.hidden && !(e.target as HTMLElement).closest('.menu-wrap')) setMenu(false); });

// Tabs: Chat | Office | Terminal at <= 900px; Office | Terminal over the right column when wider (chat is always shown there).
// The Terminal tab needs a selected worker.
type Tab = 'chat' | 'office' | 'terminal';
for (const b of Array.from(document.querySelectorAll<HTMLButtonElement>('[data-tab-btn]'))) {
  b.addEventListener('click', () => {
    const tab = b.dataset['tabBtn'] as Tab;
    // The terminal of the selected worker stays open behind the Office tab; showing it again refits it (ResizeObserver).
    if (tab !== 'terminal' || selectedId) setTab(tab);
  });
}
function setTab(tab: Tab): void { app.dataset['tab'] = tab; syncTabs(); }
// Wider than 900px the chat is always on screen: a Chat tab chosen on a narrow window becomes Office.
const wide = matchMedia('(min-width: 901px)');
wide.addEventListener('change', () => { if (wide.matches && app.dataset['tab'] === 'chat') setTab('office'); });
function syncTabs(): void {
  if (app.dataset['tab'] === 'terminal' && !selectedId) app.dataset['tab'] = 'office';
  for (const b of Array.from(document.querySelectorAll<HTMLButtonElement>('[data-tab-btn]'))) {
    b.setAttribute('aria-selected', String(b.dataset['tabBtn'] === app.dataset['tab']));
    if (b.dataset['tabBtn'] === 'terminal') b.disabled = !selectedId;
  }
}

// Events
const statusBefore = new Map<string, string>();
function onEvent(e: AgentEvent): void {
  if (e.type === 'terminal.data') { term.handleEvent(e); return; }
  chat.handleEvent(e);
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
  try { stored = localStorage.getItem('agentlounge.locale'); } catch { /* storage unavailable */ }
  let locale = detectLocale(stored, navigator.language);
  if (!stored) {
    const s = await bridge.invoke('settings.get', {});
    if (s.ok) locale = s.data.locale;
  }
  setLocale(locale);
  syncTabs();
  labels();
  bridge.onEvent(onEvent);
  void chat.load();
  void maybeWelcome();
  // Demo/screenshot helper: ?panel=permissions|changes|doctor opens a view at start.
  const want = new URLSearchParams(location.search).get('panel');
  if (bridge.demo && (want === 'permissions' || want === 'changes' || want === 'doctor' || want === 'about')) {
    panels.open(want);
    // Screenshot helpers (demo only): ?confirm opens the revert confirmation, ?explain opens the hook explanation.
    const q = new URLSearchParams(location.search);
    const press = (sel: string): void => { setTimeout(() => document.querySelector<HTMLButtonElement>(sel)?.click(), 300); };
    if (want === 'changes' && q.has('confirm')) press('#panel .change-row .row-head button');
    if (want === 'doctor' && q.has('explain')) press('#panel .check-row[data-ok="false"] > button');
  }
})();

/** First-open screen (C3): once, and never for someone who already has workers or folders. Demo: only with ?welcome. */
async function maybeWelcome(): Promise<void> {
  let flagSet = false;
  try { flagSet = localStorage.getItem(WELCOME_FLAG) === '1'; } catch { /* storage unavailable */ }
  const forced = new URLSearchParams(location.search).has('welcome');
  if (!bridge.demo && flagSet) return;
  let agents = 0, projects = 0;
  if (!bridge.demo) {
    const [a, p] = await Promise.all([bridge.invoke('agents.list', {}), bridge.invoke('projects.list', {})]);
    agents = a.ok ? a.data.length : 0;
    projects = p.ok ? p.data.length : 0;
  }
  if (shouldShowWelcome({ flagSet, agents, projects, demo: bridge.demo, forced })) welcome.open();
  else if (!bridge.demo) setWelcomed(); // an existing user: never show it later either
}
