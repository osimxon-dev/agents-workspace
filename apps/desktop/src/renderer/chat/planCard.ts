// Plan card above the chat: the coordinator's tasks and the approve button. Tasks run only after the user approves.
import type { PlanInfo } from '@agentlounge/shared';
import type { Bridge } from '../ipc/bridge';
import { errorText } from '../ipc/errors';
import { t } from '../i18n';
import { planCanApprove } from './chatModel';

export interface PlanCard {
  /** Shows this plan (from `plan.updated`). */
  set(plan: PlanInfo): void;
  /** Draws the card again (after a language change). */
  render(): void;
}

export function mountPlanCard(root: HTMLElement, bridge: Bridge, announce: (msg: string) => void): PlanCard {
  const planEl = root.querySelector<HTMLElement>('[data-plan]')!;
  const planTitle = root.querySelector<HTMLElement>('[data-plan-title]')!;
  const planStatus = root.querySelector<HTMLElement>('[data-plan-status]')!;
  const planHint = root.querySelector<HTMLElement>('[data-plan-hint]')!;
  const planTasks = root.querySelector<HTMLOListElement>('[data-plan-tasks]')!;
  const planErr = root.querySelector<HTMLElement>('[data-plan-error]')!;
  const approveBtn = root.querySelector<HTMLButtonElement>('[data-plan-approve]')!;

  let plan: PlanInfo | undefined;
  let approving = false;

  function taskRow(task: PlanInfo['tasks'][number]): HTMLLIElement {
    const li = document.createElement('li');
    const line = document.createElement('div');
    line.className = 'task-line';
    const title = document.createElement('span');
    title.textContent = task.title;
    const status = document.createElement('span');
    status.className = 'task-status';
    status.textContent = t(`task.${task.status}`);
    line.append(title, status);
    li.append(line);
    if (task.brief) {
      const brief = document.createElement('p');
      brief.className = 'task-brief';
      brief.textContent = task.brief;
      li.append(brief);
    }
    if (task.acceptance) {
      const acc = document.createElement('p');
      acc.className = 'task-acceptance';
      acc.textContent = t('plan.acceptance', { text: task.acceptance });
      li.append(acc);
    }
    return li;
  }

  function renderPlan(): void {
    planEl.hidden = !plan;
    if (!plan) return;
    planEl.dataset['status'] = plan.status;
    planTitle.textContent = t('plan.title');
    planStatus.textContent = t(`plan.status.${plan.status}`);
    const waiting = planCanApprove(plan);
    planHint.hidden = !waiting;
    planHint.textContent = t('plan.hint');
    planTasks.replaceChildren(...plan.tasks.map(taskRow));
    approveBtn.hidden = !waiting;
    approveBtn.textContent = t('plan.approve');
    approveBtn.disabled = approving;
  }

  approveBtn.addEventListener('click', () => {
    if (!plan || approving) return;
    approving = true;
    planErr.hidden = true;
    renderPlan();
    void bridge.invoke('plan.approve', { planId: plan.id }).then((r) => {
      approving = false;
      if (!r.ok) {
        planErr.textContent = t('plan.approveError', { msg: errorText(r.error) });
        planErr.hidden = false;
        announce(planErr.textContent);
      }
      // On success the status change arrives as `plan.updated`.
      renderPlan();
    });
  });

  return {
    set(p) {
      plan = p;
      renderPlan();
    },
    render: renderPlan,
  };
}
