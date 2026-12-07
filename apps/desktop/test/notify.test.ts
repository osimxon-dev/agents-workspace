import type { Locale } from '@agentlounge/shared';
import { describe, expect, it, vi } from 'vitest';
import {
  createNotifier,
  formatNotification,
  type NotificationContent,
  type NotificationLike,
  type NotifyKind,
} from '../src/main/notify.js';
import { SqliteStore } from '../src/main/store.js';

const KINDS: NotifyKind[] = ['permission_requested', 'not_started', 'plan_proposed', 'task_failed'];
const LOCALES: Locale[] = ['uz', 'en', 'ru'];

function makeMockNotificationFactory() {
  const shown: Array<NotificationContent & { click?: () => void }> = [];
  const createNotification = (opts: NotificationContent): NotificationLike => {
    const record: NotificationContent & { click?: () => void } = { ...opts };
    return {
      on(event, listener) {
        if (event === 'click') record.click = listener;
      },
      show() {
        shown.push(record);
      },
    };
  };
  return { shown, createNotification };
}

describe('formatNotification', () => {
  it('formats all 4 events in uz, en, and ru with only worker name and short reason', () => {
    for (const kind of KINDS) {
      for (const locale of LOCALES) {
        const res = formatNotification({ kind, workerId: 'w-1', workerName: 'Agent 1' }, locale);
        expect(res).not.toBeNull();
        expect(res!.title.length).toBeGreaterThan(0);
        expect(res!.body).toContain('Agent 1');
      }
    }
  });

  it('returns null when workerName is empty', () => {
    expect(formatNotification({ kind: 'permission_requested', workerId: 'w-1', workerName: '   ' }, 'en')).toBeNull();
  });
});

describe('createNotifier', () => {
  it('shows notification when supported, unfocused, and enabled, and focuses window on click', () => {
    const { shown, createNotification } = makeMockNotificationFactory();
    const focusWindow = vi.fn();
    const notifier = createNotifier({
      isSupported: () => true,
      isFocused: () => false,
      isEnabled: () => true,
      getLocale: () => 'en',
      createNotification,
      focusWindow,
      now: () => 1_000,
    });

    expect(notifier.notify({ kind: 'permission_requested', workerId: 'w-1', workerName: 'Agent 1' })).toBe(true);
    expect(shown).toHaveLength(1);
    expect(shown[0]?.body).toContain('Agent 1');

    shown[0]?.click?.();
    expect(focusWindow).toHaveBeenCalledTimes(1);
  });

  it('does not show notification when window is focused', () => {
    const { shown, createNotification } = makeMockNotificationFactory();
    const notifier = createNotifier({
      isSupported: () => true,
      isFocused: () => true,
      isEnabled: () => true,
      getLocale: () => 'uz',
      createNotification,
      focusWindow: vi.fn(),
    });

    expect(notifier.notify({ kind: 'plan_proposed', workerId: 'c-1', workerName: 'Coordinator' })).toBe(false);
    expect(shown).toHaveLength(0);
  });

  it('does not show notification when setting is disabled', () => {
    const { shown, createNotification } = makeMockNotificationFactory();
    const notifier = createNotifier({
      isSupported: () => true,
      isFocused: () => false,
      isEnabled: () => false,
      getLocale: () => 'ru',
      createNotification,
      focusWindow: vi.fn(),
    });

    expect(notifier.notify({ kind: 'task_failed', workerId: 'w-2', workerName: 'Agent 2' })).toBe(false);
    expect(shown).toHaveLength(0);
  });

  it('does not show notification when Notification.isSupported() is false', () => {
    const { shown, createNotification } = makeMockNotificationFactory();
    const notifier = createNotifier({
      isSupported: () => false,
      isFocused: () => false,
      isEnabled: () => true,
      getLocale: () => 'en',
      createNotification,
      focusWindow: vi.fn(),
    });

    expect(notifier.notify({ kind: 'not_started', workerId: 'w-1', workerName: 'Agent 1' })).toBe(false);
    expect(shown).toHaveLength(0);
  });

  it('rate-limits duplicate (workerId, kind) within 30 seconds', () => {
    let clock = 10_000;
    const { shown, createNotification } = makeMockNotificationFactory();
    const notifier = createNotifier({
      isSupported: () => true,
      isFocused: () => false,
      isEnabled: () => true,
      getLocale: () => 'en',
      createNotification,
      focusWindow: vi.fn(),
      now: () => clock,
    });

    expect(notifier.notify({ kind: 'permission_requested', workerId: 'w-1', workerName: 'Agent 1' })).toBe(true);
    clock += 29_999;
    expect(notifier.notify({ kind: 'permission_requested', workerId: 'w-1', workerName: 'Agent 1' })).toBe(false);
    // Different kind or different worker still notifies immediately.
    expect(notifier.notify({ kind: 'task_failed', workerId: 'w-1', workerName: 'Agent 1' })).toBe(true);
    expect(notifier.notify({ kind: 'permission_requested', workerId: 'w-2', workerName: 'Agent 2' })).toBe(true);
    // At 30_000ms after first notification, same (workerId, kind) is allowed again.
    clock += 1;
    expect(notifier.notify({ kind: 'permission_requested', workerId: 'w-1', workerName: 'Agent 1' })).toBe(true);
    expect(shown).toHaveLength(4);
  });
});

describe('SqliteStore notifications setting', () => {
  it('defaults to true and persists updates', () => {
    const store = new SqliteStore(':memory:');
    expect(store.getSettings().notifications).toBe(true);
    store.setSettings({ notifications: false });
    expect(store.getSettings().notifications).toBe(false);
    store.setSettings({ notifications: true });
    expect(store.getSettings().notifications).toBe(true);
    store.close();
  });
});
