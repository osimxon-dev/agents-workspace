import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  EVENT_CHANNEL,
  channels,
  ephemeralEvent,
  errorCode,
  ipcError,
  ipcResult,
  providerSettings,
  roomEvent,
} from '../src/ipc.js';

const UUID_V7 = '01936b8c-1234-7abc-8def-0123456789ab';
const UUID_V7_2 = '01936b8c-1234-7abc-8def-0123456789ac';
const TS = '2026-12-06T10:00:00.000Z';

describe('ipcResult and providerSettings', () => {
  it('parses ok and error envelopes via ipcResult', () => {
    const schema = ipcResult(z.object({ count: z.number() }));
    expect(schema.safeParse({ ok: true, data: { count: 3 } }).success).toBe(true);
    expect(schema.safeParse({ ok: false, error: { code: 'validation', message: 'bad' } }).success).toBe(true);
    expect(schema.safeParse({ ok: true, error: { code: 'validation', message: 'bad' } }).success).toBe(false);
    expect(ipcError.safeParse({ code: 'nope', message: 'bad' }).success).toBe(false);
    expect(errorCode.options).toHaveLength(8);
  });

  it('validates providerSettings last4 length', () => {
    const base = {
      anthropic: { configured: true, last4: '1234' },
      ollama: { reachable: false, models: [] },
      secureStorage: true,
    };
    expect(providerSettings.safeParse(base).success).toBe(true);
    expect(providerSettings.safeParse({ ...base, anthropic: { configured: false } }).success).toBe(true);
    expect(providerSettings.safeParse({ ...base, anthropic: { configured: true, last4: '123' } }).success).toBe(false);
    expect(providerSettings.safeParse({ ...base, anthropic: { configured: true, last4: '12345' } }).success).toBe(
      false,
    );
  });
});

describe('channels inputs and boundaries', () => {
  it('validates message.send boundaries and strictness', () => {
    const schema = channels['message.send'].input;
    const valid = { roomId: UUID_V7, clientMsgId: 'm1', mode: 'chat' as const, text: 'hi', mentions: [] };
    expect(schema.safeParse(valid).success).toBe(true);
    expect(schema.safeParse({ ...valid, text: 'x'.repeat(20_000) }).success).toBe(true);
    expect(schema.safeParse({ ...valid, text: '' }).success).toBe(false);
    expect(schema.safeParse({ ...valid, text: 'x'.repeat(20_001) }).success).toBe(false);
    expect(schema.safeParse({ ...valid, clientMsgId: '' }).success).toBe(false);
    expect(schema.safeParse({ ...valid, extra: true }).success).toBe(false);
  });

  it('validates message.list, event.list, run.budget, and provider.setKey boundaries', () => {
    expect(channels['message.list'].input.safeParse({ roomId: UUID_V7, limit: 1 }).success).toBe(true);
    expect(channels['message.list'].input.safeParse({ roomId: UUID_V7, limit: 200 }).success).toBe(true);
    expect(channels['message.list'].input.safeParse({ roomId: UUID_V7, limit: 0 }).success).toBe(false);
    expect(channels['message.list'].input.safeParse({ roomId: UUID_V7, limit: 201 }).success).toBe(false);

    expect(channels['event.list'].input.safeParse({ roomId: UUID_V7, after: 0 }).success).toBe(true);
    expect(channels['event.list'].input.safeParse({ roomId: UUID_V7, after: -1 }).success).toBe(false);

    expect(channels['run.budget'].input.safeParse({ runId: UUID_V7, addTokens: 1 }).success).toBe(true);
    expect(channels['run.budget'].input.safeParse({ runId: UUID_V7, addTokens: 0 }).success).toBe(false);

    expect(channels['provider.setKey'].input.safeParse({ key: '12345678' }).success).toBe(true);
    expect(channels['provider.setKey'].input.safeParse({ key: '1234567' }).success).toBe(false);
    expect(channels['provider.setKey'].input.safeParse({ key: 'k'.repeat(500) }).success).toBe(true);
    expect(channels['provider.setKey'].input.safeParse({ key: 'k'.repeat(501) }).success).toBe(false);
  });

  it('validates settings, project, bot, run.approve, change.undo, and permission.decide channels', () => {
    expect(channels['settings.set'].input.safeParse({ locale: 'uz' }).success).toBe(true);
    expect(channels['settings.set'].input.safeParse({ locale: 'de' }).success).toBe(false);
    expect(channels['project.update'].input.safeParse({ roomId: UUID_V7, name: '' }).success).toBe(false);
    expect(channels['project.update'].input.safeParse({ roomId: UUID_V7, approvalMode: 'auto' }).success).toBe(true);
    expect(
      channels['bot.save'].input.safeParse({
        roomId: UUID_V7,
        name: 'Planner',
        role: 'Lead',
        instructions: 'Plan',
        model: 'claude',
        spriteKey: 'lead',
        tools: [],
        isCoordinator: true,
        isEnabled: true,
      }).success,
    ).toBe(true);
    expect(
      channels['run.approve'].input.safeParse({
        runId: UUID_V7,
        tasks: [{ id: UUID_V7_2, title: 'T1', assigneeBotId: UUID_V7, dependsOn: [] }],
      }).success,
    ).toBe(true);
    expect(channels['change.undo'].input.safeParse({ runId: UUID_V7, force: false }).success).toBe(true);
    expect(channels['permission.decide'].input.safeParse({ requestId: UUID_V7, allow: true }).success).toBe(true);
  });
});

describe('roomEvent and ephemeralEvent', () => {
  it('validates stored events with seq >= 1 and rejects seq <= 0 or wrong v', () => {
    const valid = {
      v: 1 as const,
      type: 'bot.status' as const,
      roomId: UUID_V7,
      seq: 1,
      ts: TS,
      payload: { botId: UUID_V7_2, status: 'working' as const },
    };
    expect(roomEvent.safeParse(valid).success).toBe(true);
    expect(roomEvent.safeParse({ ...valid, seq: 0 }).success).toBe(false);
    expect(roomEvent.safeParse({ ...valid, v: 2 }).success).toBe(false);
    expect(
      roomEvent.safeParse({
        v: 1,
        type: 'file.reverted',
        roomId: UUID_V7,
        seq: 2,
        ts: TS,
        payload: { runId: UUID_V7, changeIds: [UUID_V7_2] },
      }).success,
    ).toBe(true);
  });

  it('validates ephemeral events and EVENT_CHANNEL constant', () => {
    expect(EVENT_CHANNEL).toBe('agentlounge:event');
    expect(
      ephemeralEvent.safeParse({
        v: 1,
        type: 'message.delta',
        roomId: UUID_V7,
        ts: TS,
        payload: { messageId: UUID_V7, botId: UUID_V7_2, text: 'chunk' },
      }).success,
    ).toBe(true);
    expect(
      ephemeralEvent.safeParse({
        v: 1,
        type: 'error',
        roomId: UUID_V7,
        ts: TS,
        payload: { code: 'internal', message: 'boom' },
      }).success,
    ).toBe(true);
  });
});
