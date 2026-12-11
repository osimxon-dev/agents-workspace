import '@teamhouse/tokens/tokens.css';
// The old style.css, cut into contiguous parts: keep this order (later rules override earlier ones).
import '../styles/base.css';
import '../styles/layout.css';
import '../styles/agents.css';
import '../styles/terminal.css';
import '../styles/dialogs.css';
import '../styles/responsive.css';
import '../styles/panels.css';
import '../styles/chat.css';
import '../styles/voice.css';
import '../styles/welcome.css';
import '../styles/limit.css';
import '../styles/polish.css';
import '../styles/motion.css';
import { summarize } from '@teamhouse/world';
import type { AgentEvent, AgentSession } from '@teamhouse/shared';
import { STARTUP_PROMPT_TOOL } from '../ipc/startup';
import { getBridge } from '../ipc/bridge';
import { migrateStorageKeys } from '../legacy/legacy';
import { AgentStore } from '../state/store';
import { detectLocale, setLocale, statusLabel, t, type Locale } from '../i18n';
import { mountOffice } from '../office/office';
import { fillEmpty } from '../utils/emptyState';
import { mountAgentList } from '../agents/agentList';
import { createTerminalPanel } from '../terminal/terminal';
import { createAddDialog } from '../dialogs/addDialog';
import { errorText } from '../ipc/errors';
import { createPanels } from '../panels/panels';
import { mountChat } from '../chat/chatView';
import { createWelcome } from '../dialogs/welcome';
import { limitMeters } from '../agents/limits';
import { renderLimitPanel } from '../agents/limitPanel';
import { SubagentBoard } from '../agents/subagents';
import { $ } from '../utils/dom';
import { applyLabels } from './labels';
import { setupMenu } from './menu';
import { createSoundPlayer } from './sound';
import { createSoundControl } from './soundControl';
import { setupTabs } from './tabs';
import { maybeWelcome, setWelcomed } from './firstOpen';

try { migrateStorageKeys(localStorage); } catch { /* storage unavailable */ } // settings saved under the old name

const app = $('#app');

const bridge = getBridge();
const store = new AgentStore();
const subagents = new SubagentBoard(); // small characters next to their worker (`subagents.updated`)
let selectedId: string | null = null;

// A guest (terminal session) only opens its info view: never the terminal, Stop or chat.
const pick = (id: string | null): void => { if (id && store.guest(id)) panels.openGuest(id); else select(id); };
const office = mountOffice($<HTMLCanvasElement>('#office'), pick, { onChat: () => tabs.setTab('chat') });
const list = mountAgentList($('#team'), (id) => select(id), (id) => panels.openGuest(id));
const term = createTerminalPanel($('#terminal'), bridge, () => { /* canvas follows its container via ResizeObserver */ });
// A new worker opens in the Terminal tab: Claude may ask about trusting the folder there before it starts.
const addDialog = createAddDialog($<HTMLDialogElement>('#add-dialog'), bridge, (a: AgentSession) => { store.upsert(a); select(a.id); }, () => store.list().map((a) => a.spriteKey));
term.onClose(() => { select(null, false); tabs.setTab('office'); });
const panels = createPanels($<HTMLDialogElement>('#panel'), bridge, store, (id) => store.get(id)?.name ?? id.slice(0, 8));
const welcome = createWelcome($<HTMLDialogElement>('#welcome'), bridge, () => addDialog.open(), () => panels.open('doctor'), setWelcomed);

const live = $('#live');
const announce = (msg: string): void => { live.textContent = msg; };
// Workers of earlier runs are not in the store: their old messages keep their name from the history list.
const pastNames = new Map<string, string>();
const nameOf = (id: string): string => store.get(id)?.name ?? pastNames.get(id) ?? id.slice(0, 8);
const chat = mountChat($<HTMLElement>('#chat'), bridge, nameOf, announce);

function select(id: string | null, openTerminal = true): void {
  selectedId = id && store.get(id) ? id : null;
  office.setSelected(selectedId);
  const a = selectedId ? store.get(selectedId) : undefined;
  // Show the Terminal tab first: xterm measures its box when it opens, and a hidden box is 0 wide.
  if (a && openTerminal) { tabs.setTab('terminal'); term.open(a.id, a.name, a.provider); }
  if (!a && openTerminal) term.open(null);
  paint();
}

function paint(): void {
  const agents = store.list();
  tabs.syncTabs();
  office.setGuestLabel(t('guest.tag'));
  office.setAgents(agents, store.guests());
  const emptyOffice = $('#office-empty');
  emptyOffice.hidden = agents.length > 0 || store.guests().length > 0;
  if (!emptyOffice.hidden) fillEmpty(emptyOffice, 'office', t('office.empty'));
  office.setTasks(store.tasks());
  office.setSubagents(subagents.all());
  list.render(agents, selectedId, store.guests());
  const a = selectedId ? store.get(selectedId) : undefined;
  $<HTMLButtonElement>('#btn-stop').hidden = !a;
  if (a) term.setTitle(`${a.name} · ${statusLabel(a.status)}`, a.provider);
  term.setStartupHint(a?.activity?.tool === STARTUP_PROMPT_TOOL);
  $('#stale-note').hidden = !store.stale;
  const pending = store.permissions().length;
  const bubble = $<HTMLButtonElement>('#perm-bubble');
  bubble.hidden = pending === 0;
  bubble.textContent = pending ? t('perm.bubble', { n: pending }) : '';
  const bubble2 = $<HTMLButtonElement>('#perm-bubble-list');
  bubble2.hidden = pending === 0;
  bubble2.textContent = bubble.textContent;
  renderLimitPanel($('#limit'), limitMeters(store.limits(), store.limitLeftPct()));
  panels.refresh();
  const s = summarize(agents);
  document.title = `TeamHouse · ${s.total}`;
}

function labels(): void { applyLabels(bridge.demo, { chat, addDialog, panels, welcome, term }, paint); soundControl.relabel(); }

async function chooseLocale(l: Locale, persist: boolean): Promise<void> {
  setLocale(l);
  if (persist) {
    try { localStorage.setItem('teamhouse.locale', l); } catch { /* storage unavailable */ }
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
const sound = createSoundPlayer();
const soundControl = createSoundControl({
  player: sound,
  menuBox: $<HTMLInputElement>('#menu-sounds'),
  chatBtn: $<HTMLButtonElement>('#chat-sound'),
  persist: (enabled) => { void bridge.invoke('settings.set', { sounds: enabled }); },
});
$('#chat-sound').addEventListener('click', () => soundControl.setSounds(!sound.isEnabled(), true));
setupMenu(
  panels,
  (l) => { void chooseLocale(l, true); },
  (enabled) => { void bridge.invoke('settings.set', { notifications: enabled }); },
  (enabled) => soundControl.setSounds(enabled, true),
  () => welcome.open(),
);

const tabs = setupTabs(app, () => selectedId);
setInterval(() => { if (store.guests().length > 0) paint(); }, 30_000); // keeps "N min ago" of guests current

// Events
const statusBefore = new Map<string, string>();
function onEvent(e: AgentEvent): void {
  if (e.type === 'terminal.data') { term.handleEvent(e); return; }
  sound.handleEvent(e);
  chat.handleEvent(e);
  panels.handleEvent(e);
  store.apply(e);
  subagents.apply(e);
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
  try { stored = localStorage.getItem('teamhouse.locale'); } catch { /* storage unavailable */ }
  let locale = detectLocale(stored, navigator.language);
  const s = await bridge.invoke('settings.get', {});
  if (s.ok) {
    if (!stored) locale = s.data.locale;
    $<HTMLInputElement>('#menu-notifications').checked = s.data.notifications ?? true;
    soundControl.setSounds(s.data.sounds ?? false, false);
  }
  setLocale(locale);
  tabs.syncTabs();
  labels();
  bridge.onEvent(onEvent);
  const past = await bridge.invoke('history.list', {});
  if (past.ok) for (const h of past.data) pastNames.set(h.id, h.name);
  void chat.load();
  void maybeWelcome(bridge, welcome);
  // Demo/screenshot helper: ?panel=permissions|changes|doctor opens a view at start.
  const want = new URLSearchParams(location.search).get('panel');
  if (bridge.demo && (want === 'permissions' || want === 'changes' || want === 'timeline' || want === 'doctor' || want === 'about')) {
    panels.open(want);
    // Screenshot helpers (demo only): ?confirm opens the revert confirmation, ?explain opens the hook explanation.
    const q = new URLSearchParams(location.search);
    const press = (sel: string): void => { setTimeout(() => document.querySelector<HTMLButtonElement>(sel)?.click(), 300); };
    if (want === 'changes' && q.has('confirm')) press('#panel .change-row .row-head button');
    if (want === 'doctor' && q.has('explain')) press('#panel .check-row[data-ok="false"] > button');
  }
})();
