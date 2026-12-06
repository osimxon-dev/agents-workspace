// One dialog, three views: permissions, changes, system check. Everything the user decides here lives in one place, not in the chat.
import type { AgentErrorInfo } from '@agentlounge/shared';
import type { ChangeInfoT, DoctorCheckT } from '../state/types';
import type { Bridge } from '../ipc/bridge';
import { errorText } from '../ipc/errors';
import type { AgentStore } from '../state/store';
import { diffStats, parseDiff, shortPath } from '../utils/diff';
import { t } from '../i18n';

export type PanelKind = 'permissions' | 'changes' | 'doctor' | 'about';

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};
const button = (label: string, cls: string, on: () => void): HTMLButtonElement => {
  const b = el('button', cls, label);
  b.type = 'button';
  b.addEventListener('click', on);
  return b;
};

export interface Panels {
  open(kind: PanelKind): void;
  close(): void;
  /** Called by main.ts after every store change so an open view stays current. */
  refresh(): void;
  relabel(): void;
  current(): PanelKind | null;
}

export function createPanels(dlg: HTMLDialogElement, bridge: Bridge, store: AgentStore, nameOf: (id: string) => string): Panels {
  const title = dlg.querySelector<HTMLElement>('[data-panel-title]')!;
  const body = dlg.querySelector<HTMLElement>('[data-panel-body]')!;
  const closeBtn = dlg.querySelector<HTMLButtonElement>('[data-panel-close]')!;
  let kind: PanelKind | null = null;
  let seenChangeVersion = -1;
  // changes view state
  let changes: { git: boolean; warning?: string; list: ChangeInfoT[] } | null = null;
  // Errors are kept as main sent them and turned into text when drawn, so a language switch re-translates them.
  let changesError: AgentErrorInfo | null = null;
  let pending: { items: ChangeInfoT[]; sessionId: string } | null = null;
  let revertNote = '';
  // doctor view state
  let checks: DoctorCheckT[] | null = null;
  let doctorBusy = false;
  let doctorError: AgentErrorInfo | null = null;
  let logError: AgentErrorInfo | null = null;
  const explained = new Set<string>();
  // permission view state
  const permError = new Map<string, AgentErrorInfo>();

  closeBtn.addEventListener('click', () => api.close());
  dlg.addEventListener('close', () => { kind = null; });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) api.close(); });

  function renderPermissions(): void {
    title.textContent = t('perm.title');
    const reqs = store.permissions();
    const wrap = el('div', 'panel-section');
    wrap.append(el('p', 'muted', t('perm.hint')));
    if (reqs.length === 0) wrap.append(el('p', 'muted', t('perm.empty')));
    const ul = el('ul', 'plain-list');
    for (const r of reqs) {
      const li = el('li', 'perm-row');
      const head = el('div', 'row-head');
      head.append(el('strong', undefined, nameOf(r.sessionId)), el('span', 'muted', ` · ${r.tool}`));
      li.append(head, el('code', 'perm-summary', r.summary));
      if (r.answerable) {
        const actions = el('div', 'row-actions');
        const answer = (allow: boolean): void => {
          void bridge.invoke('permission.answer', { requestId: r.requestId, allow }).then((res) => {
            if (!res.ok) { permError.set(r.requestId, res.error); render(); }
          });
        };
        actions.append(button(t('perm.allow'), 'primary', () => answer(true)), button(t('perm.deny'), 'danger', () => answer(false)));
        li.append(actions);
      } else li.append(el('p', 'muted', t('perm.terminalOnly')));
      const err = permError.get(r.requestId);
      if (err) { const p = el('p', 'form-error', t('perm.error', { msg: errorText(err) })); p.setAttribute('role', 'alert'); li.append(p); }
      ul.append(li);
    }
    wrap.append(ul);
    body.replaceChildren(wrap);
  }

  async function loadChanges(): Promise<void> {
    seenChangeVersion = store.changeVersion();
    const r = await bridge.invoke('change.list', {});
    if (!r.ok) { changesError = r.error; changes = null; }
    else { changesError = null; changes = { git: r.data.git, ...(r.data.warning ? { warning: r.data.warning } : {}), list: r.data.changes }; }
    if (kind === 'changes') render();
  }

  function renderChanges(): void {
    title.textContent = t('changes.title');
    if (pending) { renderConfirm(); return; }
    const wrap = el('div', 'panel-section');
    if (changesError) { const p = el('p', 'form-error', t('changes.loadError', { msg: errorText(changesError) })); p.setAttribute('role', 'alert'); wrap.append(p); }
    if (!changes) { body.replaceChildren(wrap); return; }
    if (!changes.git) wrap.append(el('p', 'notice', changes.warning ?? t('changes.nogit')));
    if (revertNote) wrap.append(el('p', 'notice', revertNote));
    wrap.append(el('p', 'muted', t('changes.bash')));
    if (changes.list.length === 0) wrap.append(el('p', 'muted', t('changes.empty')));
    const bySession = new Map<string, ChangeInfoT[]>();
    for (const c of changes.list) bySession.set(c.sessionId, [...(bySession.get(c.sessionId) ?? []), c]);
    for (const [sid, items] of bySession) {
      const sec = el('section', 'change-group');
      const head = el('div', 'row-head');
      head.append(el('h3', undefined, nameOf(sid)));
      const all = items.filter((c) => c.revertible);
      const ra = button(t('changes.revertAll'), '', () => { pending = { items: all, sessionId: sid }; render(); });
      ra.disabled = all.length === 0 || !changes.git;
      head.append(ra);
      sec.append(head);
      const ul = el('ul', 'plain-list');
      for (const c of items) {
        const li = el('li', 'change-row');
        const line = el('div', 'row-head');
        const path = el('code', 'path', shortPath(c.path));
        path.title = c.path;
        line.append(path, el('span', 'muted', ` ${t(c.kind === 'create' ? 'changes.create' : 'changes.edit')}`));
        const rv = button(t('changes.revert'), '', () => { pending = { items: [c], sessionId: sid }; render(); });
        rv.disabled = !c.revertible || !changes!.git;
        line.append(rv);
        li.append(line);
        if (c.conflict) li.append(el('p', 'warn', t('changes.conflict')));
        if (!c.revertible) li.append(el('p', 'muted', c.note ?? t('changes.notRevertible')));
        const det = el('details');
        det.append(el('summary', undefined, t('changes.showDiff')));
        det.append(renderDiff(c.diff));
        li.append(det);
        ul.append(li);
      }
      sec.append(ul);
      wrap.append(sec);
    }
    body.replaceChildren(wrap);
  }

  function renderDiff(diff: string): HTMLElement {
    const lines = parseDiff(diff);
    if (lines.length === 0) return el('p', 'muted', t('changes.noDiff'));
    const pre = el('div', 'diff');
    pre.setAttribute('role', 'group');
    for (const l of lines) {
      const row = el('div', `diff-line ${l.kind}`);
      row.append(el('span', 'sign', l.kind === 'add' ? '+' : l.kind === 'del' ? '−' : ' '), el('span', undefined, l.text));
      pre.append(row);
    }
    return pre;
  }

  /** Confirmation step: says exactly what will disappear before anything is touched. */
  function renderConfirm(): void {
    const p = pending!;
    const wrap = el('div', 'panel-section');
    wrap.append(el('h3', undefined, t('changes.confirmTitle')));
    const ul = el('ul', 'plain-list');
    let anyConflict = false;
    for (const c of p.items) {
      const li = el('li');
      if (c.kind === 'create') li.textContent = t('changes.willDelete', { path: c.path });
      else { const s = diffStats(c.diff); li.textContent = t('changes.willRestore', { path: c.path, add: s.add, del: s.del }); }
      if (c.conflict) { anyConflict = true; li.append(el('p', 'warn', t('changes.conflict'))); }
      ul.append(li);
    }
    wrap.append(ul);
    let forceBox: HTMLInputElement | null = null;
    if (anyConflict) {
      const lab = el('label', 'check');
      forceBox = el('input');
      forceBox.type = 'checkbox';
      lab.append(forceBox, el('span', undefined, t('changes.force')));
      wrap.append(lab);
    }
    const err = el('p', 'form-error');
    err.setAttribute('role', 'alert');
    err.hidden = true;
    const actions = el('div', 'row-actions');
    const go = button(t('changes.confirm'), 'danger', () => {
      go.disabled = true;
      void bridge.invoke('change.revert', { sessionId: p.sessionId, paths: p.items.map((c) => c.path), force: !!forceBox?.checked }).then(async (r) => {
        if (!r.ok) { err.textContent = t('changes.error', { msg: errorText(r.error) }); err.hidden = false; go.disabled = false; return; }
        const skipped = r.data.conflicts;
        revertNote = skipped.length ? t('changes.skipped', { list: skipped.map(shortPath).join(', ') }) : t('changes.done', { n: p.items.length });
        pending = null;
        await loadChanges();
      });
    });
    actions.append(button(t('changes.cancel'), '', () => { pending = null; render(); }), go);
    wrap.append(err, actions);
    body.replaceChildren(wrap);
  }

  async function runDoctor(): Promise<void> {
    doctorBusy = true; doctorError = null;
    if (kind === 'doctor') render();
    const r = await bridge.invoke('doctor.run', {});
    doctorBusy = false;
    if (r.ok) checks = r.data.checks; else doctorError = r.error;
    if (kind === 'doctor') render();
  }

  function renderDoctor(): void {
    title.textContent = t('doctor.title');
    const wrap = el('div', 'panel-section');
    const run = button(doctorBusy ? t('doctor.running') : t('doctor.run'), '', () => { void runDoctor(); });
    run.disabled = doctorBusy;
    // The error log (<userData>/logs/agentlounge.log), shown in the file manager: what to attach to a bug report.
    const openLog = button(t('doctor.openLog'), '', () => {
      openLog.disabled = true;
      void bridge.invoke('logs.open', {}).then((r) => {
        logError = r.ok ? null : r.error;
        openLog.disabled = false;
        if (kind === 'doctor') render();
      });
    });
    const head = el('div', 'doctor-actions');
    head.append(run, openLog);
    wrap.append(head);
    if (doctorError) { const p = el('p', 'form-error', t('doctor.error', { msg: errorText(doctorError) })); p.setAttribute('role', 'alert'); wrap.append(p); }
    if (logError) { const p = el('p', 'form-error', t('doctor.openLogError', { msg: errorText(logError) })); p.setAttribute('role', 'alert'); wrap.append(p); }
    const ul = el('ul', 'plain-list');
    for (const c of checks ?? []) {
      const li = el('li', 'check-row');
      li.dataset['ok'] = String(c.ok);
      const head = el('div', 'row-head');
      head.append(el('strong', undefined, t(`doctor.id.${c.id}`)), el('span', c.ok ? 'muted' : 'bad', t(c.ok ? 'doctor.ok' : 'doctor.fail')));
      li.append(head);
      if (c.id === 'global_hooks' && !c.ok) {
        const open = explained.has(c.id);
        const tg = button(open ? t('doctor.hide') : t('doctor.explain'), '', () => { if (open) explained.delete(c.id); else explained.add(c.id); render(); });
        tg.setAttribute('aria-expanded', String(open));
        li.append(tg);
        if (open) {
          const ex = el('div', 'explain');
          ex.append(el('p', undefined, t('doctor.global.what')), el('p', undefined, t('doctor.global.effect')), el('p', undefined, t('doctor.global.todo')));
          li.append(ex);
        }
      }
      const d = el('details');
      d.append(el('summary', 'muted', t('doctor.detail')), el('p', 'detail', c.detail));
      li.append(d);
      ul.append(li);
    }
    wrap.append(ul);
    body.replaceChildren(wrap);
  }

  /** Privacy in short; the same points as README "Maxfiylik". */
  function renderAbout(): void {
    title.textContent = t('about.title');
    const wrap = el('div', 'panel-section about');
    const ul = el('ul', 'about-list');
    for (const k of ['about.local', 'about.claude', 'about.creds', 'about.data']) ul.append(el('li', undefined, t(k)));
    wrap.append(el('h3', undefined, t('about.privacy')), ul);
    body.replaceChildren(wrap);
  }

  function render(): void {
    closeBtn.setAttribute('aria-label', t('panel.close'));
    if (kind === 'permissions') renderPermissions();
    else if (kind === 'changes') renderChanges();
    else if (kind === 'doctor') renderDoctor();
    else if (kind === 'about') renderAbout();
  }

  const api: Panels = {
    open(k) {
      kind = k;
      dlg.dataset['kind'] = k;
      if (!dlg.open) dlg.showModal();
      if (k === 'changes') { pending = null; revertNote = ''; void loadChanges(); }
      if (k === 'doctor' && !checks && !doctorBusy) void runDoctor();
      render();
    },
    close() { if (dlg.open) dlg.close(); kind = null; },
    refresh() {
      if (kind === 'permissions') render();
      if (kind === 'changes' && !pending && store.changeVersion() !== seenChangeVersion) void loadChanges();
    },
    relabel() { if (kind) render(); },
    current: () => kind,
  };
  return api;
}
