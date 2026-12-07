// System check view: doctor results, run again, open the error log, explain foreign global hooks.
import type { AgentErrorInfo } from '@agentlounge/shared';
import type { DoctorCheckT } from '../state/types';
import { errorText } from '../ipc/errors';
import { t } from '../i18n';
import { button, el } from '../utils/dom';
import type { PanelContext } from './context';

export interface DoctorView {
  render(): void;
  /** Opening the view: runs the check the first time (not again while one is running). */
  open(): void;
}

export function createDoctorView(ctx: PanelContext): DoctorView {
  const { title, body, bridge } = ctx;
  const render = (): void => ctx.render();
  // doctor view state
  let checks: DoctorCheckT[] | null = null;
  let doctorBusy = false;
  let doctorError: AgentErrorInfo | null = null;
  let logError: AgentErrorInfo | null = null;
  const explained = new Set<string>();

  async function runDoctor(): Promise<void> {
    doctorBusy = true;
    doctorError = null;
    if (ctx.kind() === 'doctor') render();
    const r = await bridge.invoke('doctor.run', {});
    doctorBusy = false;
    if (r.ok) checks = r.data.checks;
    else doctorError = r.error;
    if (ctx.kind() === 'doctor') render();
  }

  function renderDoctor(): void {
    title.textContent = t('doctor.title');
    const wrap = el('div', 'panel-section');
    const run = button(doctorBusy ? t('doctor.running') : t('doctor.run'), '', () => {
      void runDoctor();
    });
    run.disabled = doctorBusy;
    // The error log (<userData>/logs/agentlounge.log), shown in the file manager: what to attach to a bug report.
    const openLog = button(t('doctor.openLog'), '', () => {
      openLog.disabled = true;
      void bridge.invoke('logs.open', {}).then((r) => {
        logError = r.ok ? null : r.error;
        openLog.disabled = false;
        if (ctx.kind() === 'doctor') render();
      });
    });
    const head = el('div', 'doctor-actions');
    head.append(run, openLog);
    wrap.append(head);
    if (doctorError) {
      const p = el('p', 'form-error', t('doctor.error', { msg: errorText(doctorError) }));
      p.setAttribute('role', 'alert');
      wrap.append(p);
    }
    if (logError) {
      const p = el('p', 'form-error', t('doctor.openLogError', { msg: errorText(logError) }));
      p.setAttribute('role', 'alert');
      wrap.append(p);
    }
    const ul = el('ul', 'plain-list');
    for (const c of checks ?? []) {
      const li = el('li', 'check-row');
      li.dataset['ok'] = String(c.ok);
      const head = el('div', 'row-head');
      head.append(
        el('strong', undefined, t(`doctor.id.${c.id}`)),
        el('span', c.ok ? 'muted' : 'bad', t(c.ok ? 'doctor.ok' : 'doctor.fail')),
      );
      li.append(head);
      if (c.id === 'global_hooks' && !c.ok) {
        const open = explained.has(c.id);
        const tg = button(open ? t('doctor.hide') : t('doctor.explain'), '', () => {
          if (open) explained.delete(c.id);
          else explained.add(c.id);
          render();
        });
        tg.setAttribute('aria-expanded', String(open));
        li.append(tg);
        if (open) {
          const ex = el('div', 'explain');
          ex.append(
            el('p', undefined, t('doctor.global.what')),
            el('p', undefined, t('doctor.global.effect')),
            el('p', undefined, t('doctor.global.todo')),
          );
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

  return {
    render: renderDoctor,
    open() {
      if (!checks && !doctorBusy) void runDoctor();
    },
  };
}
