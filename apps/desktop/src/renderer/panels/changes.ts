// Changes view: files the agents changed, their diffs, and reverting them after a confirmation step.
import type { AgentErrorInfo } from '@agentlounge/shared';
import type { ChangeInfoT } from '../state/types';
import { errorText } from '../ipc/errors';
import { diffStats, parseDiff, shortPath } from '../utils/diff';
import { t } from '../i18n';
import { button, el } from '../utils/dom';
import type { PanelContext } from './context';

export interface ChangesView {
  render(): void;
  /** Opening the view: forgets a half-done revert and its note, then reloads the list. */
  open(): void;
  /** After a store change: reloads when files changed since the last load (not while confirming). */
  refresh(): void;
}

export function createChangesView(ctx: PanelContext): ChangesView {
  const { title, body, bridge, store, nameOf } = ctx;
  const render = (): void => ctx.render();
  let seenChangeVersion = -1;
  // changes view state
  let changes: { git: boolean; warning?: string; list: ChangeInfoT[] } | null = null;
  // Errors are kept as main sent them and turned into text when drawn, so a language switch re-translates them.
  let changesError: AgentErrorInfo | null = null;
  let pending: { items: ChangeInfoT[]; sessionId: string } | null = null;
  let revertNote = '';

  async function loadChanges(): Promise<void> {
    seenChangeVersion = store.changeVersion();
    const r = await bridge.invoke('change.list', {});
    if (!r.ok) {
      changesError = r.error;
      changes = null;
    } else {
      changesError = null;
      changes = { git: r.data.git, ...(r.data.warning ? { warning: r.data.warning } : {}), list: r.data.changes };
    }
    if (ctx.kind() === 'changes') render();
  }

  function renderChanges(): void {
    title.textContent = t('changes.title');
    if (pending) {
      renderConfirm();
      return;
    }
    const wrap = el('div', 'panel-section');
    if (changesError) {
      const p = el('p', 'form-error', t('changes.loadError', { msg: errorText(changesError) }));
      p.setAttribute('role', 'alert');
      wrap.append(p);
    }
    if (!changes) {
      body.replaceChildren(wrap);
      return;
    }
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
      const ra = button(t('changes.revertAll'), '', () => {
        pending = { items: all, sessionId: sid };
        render();
      });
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
        const rv = button(t('changes.revert'), '', () => {
          pending = { items: [c], sessionId: sid };
          render();
        });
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
      row.append(
        el('span', 'sign', l.kind === 'add' ? '+' : l.kind === 'del' ? '−' : ' '),
        el('span', undefined, l.text),
      );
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
      else {
        const s = diffStats(c.diff);
        li.textContent = t('changes.willRestore', { path: c.path, add: s.add, del: s.del });
      }
      if (c.conflict) {
        anyConflict = true;
        li.append(el('p', 'warn', t('changes.conflict')));
      }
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
      void bridge
        .invoke('change.revert', {
          sessionId: p.sessionId,
          paths: p.items.map((c) => c.path),
          force: !!forceBox?.checked,
        })
        .then(async (r) => {
          if (!r.ok) {
            err.textContent = t('changes.error', { msg: errorText(r.error) });
            err.hidden = false;
            go.disabled = false;
            return;
          }
          const skipped = r.data.conflicts;
          revertNote = skipped.length
            ? t('changes.skipped', { list: skipped.map(shortPath).join(', ') })
            : t('changes.done', { n: p.items.length });
          pending = null;
          await loadChanges();
        });
    });
    actions.append(
      button(t('changes.cancel'), '', () => {
        pending = null;
        render();
      }),
      go,
    );
    wrap.append(err, actions);
    body.replaceChildren(wrap);
  }

  return {
    render: renderChanges,
    open() {
      pending = null;
      revertNote = '';
      void loadChanges();
    },
    refresh() {
      if (!pending && store.changeVersion() !== seenChangeVersion) void loadChanges();
    },
  };
}
