// Chat pane: the team's messages (saved history + live), a composer, and the plan card with the approve button.
// The backend saves every message and plan; this view only shows them and sends the user's answers back.
import type { AgentEvent, PlanInfo } from '@agentlounge/shared';
import type { Bridge } from '../ipc/bridge';
import { errorText } from '../ipc/errors';
import { getLocale, t } from '../i18n';
import { mergeMessages, planCanApprove, sendPayload, type ChatMode, type ChatMsg } from './chatModel';

export interface ChatView {
  /** Loads the saved history (oldest first). Call once after the event listener is attached. */
  load(): Promise<void>;
  /** Takes `chat.message` and `plan.updated`; other events are ignored. */
  handleEvent(e: AgentEvent): void;
  /** Re-applies every label and re-renders (after a language change). */
  relabel(): void;
}

const fmtTime = (at: string): string => {
  const d = new Date(at);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString(getLocale(), { hour: '2-digit', minute: '2-digit' });
};

export function mountChat(root: HTMLElement, bridge: Bridge, nameOf: (id: string) => string, announce: (msg: string) => void): ChatView {
  const messagesEl = root.querySelector<HTMLOListElement>('[data-messages]')!;
  const emptyEl = root.querySelector<HTMLElement>('[data-messages-empty]')!;
  const form = root.querySelector<HTMLFormElement>('[data-composer]')!;
  const textarea = form.querySelector<HTMLTextAreaElement>('textarea')!;
  const sendBtn = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  const composerErr = root.querySelector<HTMLElement>('[data-composer-error]')!;
  const planEl = root.querySelector<HTMLElement>('[data-plan]')!;
  const planTitle = root.querySelector<HTMLElement>('[data-plan-title]')!;
  const planStatus = root.querySelector<HTMLElement>('[data-plan-status]')!;
  const planHint = root.querySelector<HTMLElement>('[data-plan-hint]')!;
  const planTasks = root.querySelector<HTMLOListElement>('[data-plan-tasks]')!;
  const planErr = root.querySelector<HTMLElement>('[data-plan-error]')!;
  const approveBtn = root.querySelector<HTMLButtonElement>('[data-plan-approve]')!;

  let messages: ChatMsg[] = [];
  let plan: PlanInfo | undefined;
  let sending = false;
  let approving = false;

  const modeValue = (): ChatMode => (form.querySelector<HTMLInputElement>('input[name="mode"]:checked')?.value === 'command' ? 'command' : 'chat');

  function messageRow(m: ChatMsg): HTMLLIElement {
    const li = document.createElement('li');
    li.className = 'chat-msg';
    li.dataset['from'] = m.from === 'user' ? 'user' : m.from === 'system' ? 'system' : 'agent';
    const head = document.createElement('div');
    head.className = 'chat-head';
    const who = document.createElement('span');
    who.className = 'chat-who';
    who.textContent = m.from === 'user' ? t('chat.from.user') : m.from === 'system' ? t('chat.from.system') : nameOf(m.from);
    const when = document.createElement('time');
    when.className = 'chat-time muted';
    when.dateTime = m.at;
    when.textContent = fmtTime(m.at);
    head.append(who, when);
    if (m.kind === 'command') {
      const kind = document.createElement('span');
      kind.className = 'chat-kind';
      kind.textContent = t('chat.kind.command');
      head.append(kind);
    }
    const body = document.createElement('p');
    body.className = 'chat-text';
    body.textContent = m.text;
    li.append(head, body);
    return li;
  }

  function renderMessages(): void {
    emptyEl.hidden = messages.length > 0;
    messagesEl.replaceChildren(...messages.map(messageRow));
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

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

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const payload = sendPayload(textarea.value, modeValue());
    if (!payload.text || sending) return;
    sending = true;
    sendBtn.disabled = true;
    composerErr.hidden = true;
    void bridge.invoke('chat.send', payload).then((r) => {
      sending = false;
      sendBtn.disabled = false;
      if (!r.ok) {
        composerErr.textContent = t('chat.error', { msg: errorText(r.error) });
        composerErr.hidden = false;
        return;
      }
      textarea.value = '';
      messages = mergeMessages(messages, [r.data]);
      renderMessages();
      textarea.focus();
    });
  });

  // Ctrl+Enter (Cmd+Enter on Mac) sends; plain Enter starts a new line.
  textarea.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      form.requestSubmit();
    }
  });

  function applyStaticLabels(): void {
    for (const el of Array.from(root.querySelectorAll<HTMLElement>('[data-t]'))) el.textContent = t(el.dataset['t'] ?? '');
    textarea.placeholder = t('chat.placeholder');
    emptyEl.textContent = t('chat.empty');
  }

  return {
    async load() {
      const r = await bridge.invoke('chat.history', {});
      if (!r.ok) { announce(t('chat.error', { msg: errorText(r.error) })); return; }
      messages = mergeMessages(r.data, messages);
      renderMessages();
    },
    handleEvent(e) {
      if (e.type === 'chat.message') {
        messages = mergeMessages(messages, [e.payload]);
        renderMessages();
      } else if (e.type === 'plan.updated') {
        plan = e.payload;
        renderPlan();
      }
    },
    relabel() {
      applyStaticLabels();
      renderMessages();
      renderPlan();
    },
  };
}
