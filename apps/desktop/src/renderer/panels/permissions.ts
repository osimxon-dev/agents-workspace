// Permissions view: open requests, allow or deny the ones the app can answer.
import type { AgentErrorInfo } from '@agentlounge/shared';
import { errorText } from '../ipc/errors';
import { t } from '../i18n';
import { button, el } from '../utils/dom';
import type { PanelContext } from './context';

export function createPermissionsView(ctx: PanelContext): { render(): void } {
  const { title, body, bridge, store, nameOf } = ctx;
  const render = (): void => ctx.render();
  // permission view state
  const permError = new Map<string, AgentErrorInfo>();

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
            if (!res.ok) {
              permError.set(r.requestId, res.error);
              render();
            }
          });
        };
        actions.append(
          button(t('perm.allow'), 'primary', () => answer(true)),
          button(t('perm.deny'), 'danger', () => answer(false)),
        );
        li.append(actions);
      } else li.append(el('p', 'muted', t('perm.terminalOnly')));
      const err = permError.get(r.requestId);
      if (err) {
        const p = el('p', 'form-error', t('perm.error', { msg: errorText(err) }));
        p.setAttribute('role', 'alert');
        li.append(p);
      }
      ul.append(li);
    }
    wrap.append(ul);
    body.replaceChildren(wrap);
  }

  return { render: renderPermissions };
}
