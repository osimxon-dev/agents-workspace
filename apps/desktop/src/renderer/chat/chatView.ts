// Chat pane: the team's messages (saved history + live), a composer, and the plan card with the approve button.
// The backend saves every message and plan; this view only shows them and sends the user's answers back.
import type { AgentEvent } from '@agentlounge/shared';
import type { Bridge } from '../ipc/bridge';
import { errorText } from '../ipc/errors';
import { getLocale, t } from '../i18n';
import {
  arrivedIds,
  mergeMessages,
  sendPayload,
  formatChatMessageText,
  type ChatMode,
  type ChatMsg,
} from './chatModel';
import { mountPlanCard } from './planCard';
import { mountVoice } from './voiceView';
import { fillEmpty } from '../utils/emptyState';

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

export function mountChat(
  root: HTMLElement,
  bridge: Bridge,
  nameOf: (id: string) => string,
  announce: (msg: string) => void,
): ChatView {
  const messagesEl = root.querySelector<HTMLOListElement>('[data-messages]')!;
  const emptyEl = root.querySelector<HTMLElement>('[data-messages-empty]')!;
  const form = root.querySelector<HTMLFormElement>('[data-composer]')!;
  const textarea = form.querySelector<HTMLTextAreaElement>('textarea')!;
  const sendBtn = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  const composerErr = root.querySelector<HTMLElement>('[data-composer-error]')!;
  const planCard = mountPlanCard(root, bridge, announce);
  const voice = mountVoice(root, bridge, form, textarea, announce);

  let messages: ChatMsg[] = [];
  let sending = false;
  // Messages already on screen. The first load does not animate; later arrivals slide in.
  let loaded = false;
  const onScreen = new Set<string>();
  let fresh = new Set<string>();

  const modeValue = (): ChatMode =>
    form.querySelector<HTMLInputElement>('input[name="mode"]:checked')?.value === 'command' ? 'command' : 'chat';

  function messageRow(m: ChatMsg): HTMLLIElement {
    const li = document.createElement('li');
    li.className = fresh.has(m.id) ? 'chat-msg chat-in' : 'chat-msg';
    li.dataset['from'] = m.from === 'user' ? 'user' : m.from === 'system' ? 'system' : 'agent';
    const head = document.createElement('div');
    head.className = 'chat-head';
    const who = document.createElement('span');
    who.className = 'chat-who';
    who.textContent =
      m.from === 'user' ? t('chat.from.user') : m.from === 'system' ? t('chat.from.system') : nameOf(m.from);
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
    body.textContent = formatChatMessageText(m, t);
    li.append(head, body);
    return li;
  }

  function renderMessages(): void {
    fresh = onScreen.size > 0 || loaded ? arrivedIds(onScreen, messages) : new Set();
    for (const m of messages) onScreen.add(m.id);
    emptyEl.hidden = messages.length > 0;
    messagesEl.replaceChildren(...messages.map(messageRow));
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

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
    for (const el of Array.from(root.querySelectorAll<HTMLElement>('[data-t]')))
      el.textContent = t(el.dataset['t'] ?? '');
    textarea.placeholder = t('chat.placeholder');
    fillEmpty(emptyEl, 'chat', t('chat.empty'));
  }

  return {
    async load() {
      void voice.load(); // the locale is set by now: the voice language follows it until the person picks one
      const r = await bridge.invoke('chat.history', {});
      if (!r.ok) {
        announce(t('chat.error', { msg: errorText(r.error) }));
        return;
      }
      messages = mergeMessages(r.data, messages);
      renderMessages();
      loaded = true;
    },
    handleEvent(e) {
      if (e.type === 'chat.message') {
        messages = mergeMessages(messages, [e.payload]);
        renderMessages();
      } else if (e.type === 'plan.updated') {
        planCard.set(e.payload);
      }
    },
    relabel() {
      applyStaticLabels();
      renderMessages();
      planCard.render();
      voice.relabel();
    },
  };
}
