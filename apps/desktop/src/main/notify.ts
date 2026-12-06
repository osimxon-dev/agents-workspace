import type { Locale } from '@agentlounge/shared';

export type NotifyKind = 'permission_requested' | 'not_started' | 'plan_proposed' | 'task_failed';

export interface NotifyEvent {
  kind: NotifyKind;
  workerId: string;
  workerName: string;
}

export interface NotificationContent {
  title: string;
  body: string;
}

export interface NotificationLike {
  on(event: 'click', listener: () => void): void;
  show(): void;
}

export interface NotifierDeps {
  isSupported: () => boolean;
  isFocused: () => boolean;
  isEnabled: () => boolean;
  getLocale: () => Locale;
  createNotification: (opts: NotificationContent) => NotificationLike;
  focusWindow: () => void;
  now?: () => number;
}

const COOLDOWN_MS = 30_000;

const MESSAGES: Record<Locale, Record<NotifyKind, { title: string; body: (name: string) => string }>> = {
  uz: {
    permission_requested: { title: 'Ruxsat kerak', body: (name) => `${name} ruxsat so‘rayapti` },
    not_started: { title: 'Terminalda savol bor', body: (name) => `${name} javob kutyapti` },
    plan_proposed: { title: 'Reja tayyor', body: (name) => `${name} reja tasdiqlanishini kutyapti` },
    task_failed: { title: 'Vazifa bajarilmadi', body: (name) => `${name}: vazifa bajarilmadi` },
  },
  en: {
    permission_requested: { title: 'Permission needed', body: (name) => `${name} is asking for permission` },
    not_started: { title: 'Question in terminal', body: (name) => `${name} is waiting for an answer` },
    plan_proposed: { title: 'Plan ready', body: (name) => `${name} is waiting for plan approval` },
    task_failed: { title: 'Task failed', body: (name) => `${name}: task failed` },
  },
  ru: {
    permission_requested: { title: 'Нужно разрешение', body: (name) => `${name} запрашивает разрешение` },
    not_started: { title: 'Вопрос в терминале', body: (name) => `${name} ждёт ответа` },
    plan_proposed: { title: 'План готов', body: (name) => `${name} ждёт подтверждения плана` },
    task_failed: { title: 'Задача не выполнена', body: (name) => `${name}: задача не выполнена` },
  },
};

/** Pure formatter: maps an agent notification event and locale to a short title/body without sensitive details. */
export function formatNotification(event: NotifyEvent, locale: Locale): NotificationContent | null {
  const dict = MESSAGES[locale];
  if (!dict) return null;
  const entry = dict[event.kind];
  if (!entry) return null;
  const name = event.workerName.trim();
  if (!name) return null;
  return { title: entry.title, body: entry.body(name) };
}

/** Creates a rate-limited desktop notifier that only fires when supported, enabled, and the window is unfocused. */
export function createNotifier(deps: NotifierDeps): { notify(event: NotifyEvent): boolean } {
  const lastShown = new Map<string, number>();
  const now = deps.now ?? Date.now;

  return {
    notify(event: NotifyEvent): boolean {
      if (!deps.isSupported() || deps.isFocused() || !deps.isEnabled()) return false;
      const content = formatNotification(event, deps.getLocale());
      if (!content) return false;

      const key = `${event.workerId}:${event.kind}`;
      const ts = now();
      const prev = lastShown.get(key);
      if (prev !== undefined && ts - prev < COOLDOWN_MS) return false;

      lastShown.set(key, ts);
      const n = deps.createNotification(content);
      n.on('click', () => deps.focusWindow());
      n.show();
      return true;
    },
  };
}
