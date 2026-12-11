import { describe, expect, it } from 'vitest';
import type { AgentEvent, AgentSession } from '@teamhouse/shared';
import { AgentStore } from '../src/renderer/state/store';
import { DICTS, LOCALES, detectLocale, summaryText } from '../src/renderer/i18n';
import { DEMO_AGENTS } from '../src/renderer/fixtures/demo';

const ts = '2026-12-02T10:00:00.000Z';
const snap = (seq: number, agents: AgentSession[]): AgentEvent => ({
  v: 1,
  seq,
  ts,
  type: 'agents.snapshot',
  payload: { agents },
});
const a1 = DEMO_AGENTS[0]!;
const a2 = DEMO_AGENTS[1]!;

describe('AgentStore', () => {
  it('snapshot replaces the list; added/updated/removed follow', () => {
    const s = new AgentStore();
    s.apply(snap(1, [a1]));
    s.apply({ v: 1, seq: 2, ts, type: 'agent.added', payload: a2 });
    expect(s.list().map((a) => a.name)).toEqual(['Nur', 'Ali']);
    s.apply({ v: 1, seq: 3, ts, type: 'agent.updated', payload: { id: a2.id, patch: { status: 'idle' } } });
    expect(s.get(a2.id)!.status).toBe('idle');
    s.apply({ v: 1, seq: 4, ts, type: 'agent.removed', payload: { id: a2.id, reason: 'killed' } });
    expect(s.list()).toHaveLength(1);
    expect(s.stale).toBe(false);
  });
  it('clears activity when main sends activity: undefined', () => {
    const s = new AgentStore();
    s.apply(snap(1, [a2]));
    expect(s.get(a2.id)!.activity).toBeDefined();
    s.apply({
      v: 1,
      seq: 2,
      ts,
      type: 'agent.updated',
      payload: { id: a2.id, patch: { status: 'idle', activity: undefined } },
    });
    expect(s.get(a2.id)!.activity).toBeUndefined();
    expect('activity' in s.get(a2.id)!).toBe(false);
  });
  it('ignores duplicates and marks a gap as stale until the next snapshot', () => {
    const s = new AgentStore();
    s.apply(snap(5, [a1]));
    s.apply({ v: 1, seq: 5, ts, type: 'agent.added', payload: a2 });
    expect(s.list()).toHaveLength(1);
    s.apply({ v: 1, seq: 9, ts, type: 'agent.added', payload: a2 });
    expect(s.stale).toBe(true);
    s.apply(snap(10, [a1, a2]));
    expect(s.stale).toBe(false);
  });
  it('an update for an unknown agent marks the list stale instead of inventing one', () => {
    const s = new AgentStore();
    s.apply(snap(1, [a1]));
    s.apply({ v: 1, seq: 2, ts, type: 'agent.updated', payload: { id: a2.id, patch: { status: 'idle' } } });
    expect(s.list()).toHaveLength(1);
    expect(s.stale).toBe(true);
  });
  it('notifies subscribers once per applied event', () => {
    const s = new AgentStore();
    let n = 0;
    s.subscribe(() => n++);
    s.apply(snap(1, [a1]));
    s.apply({ v: 1, seq: 2, ts, type: 'agent.added', payload: a2 });
    expect(n).toBe(2);
  });
});

describe('i18n', () => {
  it('uz, en and ru have exactly the same keys', () => {
    const keys = (l: (typeof LOCALES)[number]) => Object.keys(DICTS[l]).sort();
    expect(keys('en')).toEqual(keys('uz'));
    expect(keys('en')).toEqual(keys('ru'));
  });
  it('has no empty strings and keeps placeholders identical', () => {
    const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    for (const k of Object.keys(DICTS.en)) {
      for (const l of LOCALES) {
        expect(DICTS[l][k], `${l}:${k}`).toBeTruthy();
        expect(ph(DICTS[l][k]!), `${l}:${k}`).toBe(ph(DICTS.en[k]!));
      }
    }
  });
  it('names every agent status and role in every language', () => {
    for (const l of LOCALES)
      for (const s of [
        'starting',
        'thinking',
        'typing',
        'reading',
        'running',
        'waiting_permission',
        'waiting_input',
        'idle',
        'exited',
        'error',
      ])
        expect(DICTS[l][`status.${s}`]).toBeTruthy();
  });
  it('summary line uses plural forms', () => {
    expect(summaryText('en', 1, 1)).toBe('1 worker · 1 working');
    expect(summaryText('en', 6, 3)).toBe('6 workers · 3 working');
    expect(summaryText('uz', 6, 3)).toBe('6 ishchi · 3 ishlayapti');
    expect(summaryText('ru', 1, 1)).toBe('1 работник · 1 работает');
    expect(summaryText('ru', 2, 2)).toBe('2 работника · 2 работают');
    expect(summaryText('ru', 5, 11)).toBe('5 работников · 11 работают');
  });
  it('detects locale from storage first, then browser language', () => {
    expect(detectLocale('ru', 'en-US')).toBe('ru');
    expect(detectLocale(null, 'ru-RU')).toBe('ru');
    expect(detectLocale(null, 'de')).toBe('uz');
  });
});
