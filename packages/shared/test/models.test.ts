import { describe, expect, it } from 'vitest';
import {
  bot,
  botStatus,
  fileChange,
  id,
  locale,
  message,
  messageKind,
  permissionRequest,
  providerKind,
  room,
  run,
  runStatus,
  task,
  taskStatus,
  timestamp,
} from '../src/models.js';

const UUID_V7 = '01936b8c-1234-7abc-8def-0123456789ab';
const UUID_V7_2 = '01936b8c-1234-7abc-8def-0123456789ac';
const UUID_V4 = '3f6c1a52-8d0e-4b7a-9c11-0a1b2c3d4e51';
const TS = '2026-12-06T10:00:00.000Z';

describe('models primitives and enums', () => {
  it('validates uuidv7 ids and rejects non-v7 or malformed ids', () => {
    expect(id.safeParse(UUID_V7).success).toBe(true);
    expect(id.safeParse(UUID_V4).success).toBe(false);
    expect(id.safeParse('not-a-uuid').success).toBe(false);
    expect(id.safeParse('').success).toBe(false);
  });

  it('validates ISO UTC timestamps and rejects invalid date strings', () => {
    expect(timestamp.safeParse(TS).success).toBe(true);
    expect(timestamp.safeParse('2026-12-06T10:00:00Z').success).toBe(true);
    expect(timestamp.safeParse('2026-12-06').success).toBe(false);
    expect(timestamp.safeParse('not-a-timestamp').success).toBe(false);
  });

  it('validates enum options strictly', () => {
    expect(locale.options).toEqual(['uz', 'en', 'ru']);
    expect(locale.safeParse('fr').success).toBe(false);
    expect(providerKind.safeParse('anthropic').success).toBe(true);
    expect(providerKind.safeParse('openai').success).toBe(false);
    expect(botStatus.safeParse('reviewing').success).toBe(true);
    expect(botStatus.safeParse('sleeping').success).toBe(false);
    expect(messageKind.safeParse('voice_transcript').success).toBe(true);
    expect(runStatus.safeParse('awaiting_approval').success).toBe(true);
    expect(taskStatus.safeParse('proposed').success).toBe(true);
  });
});

describe('room and bot schemas', () => {
  const validRoom = {
    id: UUID_V7,
    ownerId: UUID_V7_2,
    name: 'AgentLounge',
    rootPath: '/repo/project',
    provider: 'anthropic' as const,
    approvalMode: 'manual' as const,
    isPaused: false,
    lastSeq: 0,
    createdAt: TS,
  };

  it('accepts valid room and rejects empty name/rootPath or negative/float lastSeq', () => {
    expect(room.safeParse(validRoom).success).toBe(true);
    expect(room.safeParse({ ...validRoom, name: '' }).success).toBe(false);
    expect(room.safeParse({ ...validRoom, rootPath: '' }).success).toBe(false);
    expect(room.safeParse({ ...validRoom, lastSeq: -1 }).success).toBe(false);
    expect(room.safeParse({ ...validRoom, lastSeq: 1.5 }).success).toBe(false);
    expect(room.safeParse({ ...validRoom, approvalMode: 'always' }).success).toBe(false);
  });

  const validBot = {
    id: UUID_V7,
    roomId: UUID_V7_2,
    name: 'Coder',
    role: 'Developer',
    instructions: 'Write clean code',
    model: 'claude-sonnet',
    spriteKey: 'dev-1',
    tools: ['read_file', 'write_file'],
    isCoordinator: false,
    isEnabled: true,
    status: 'idle' as const,
  };

  it('accepts valid bot with optional voiceKey and rejects empty name or bad status', () => {
    expect(bot.safeParse(validBot).success).toBe(true);
    expect(bot.safeParse({ ...validBot, voiceKey: 'uz-male-1' }).success).toBe(true);
    expect(bot.safeParse({ ...validBot, name: '' }).success).toBe(false);
    expect(bot.safeParse({ ...validBot, status: 'offline' }).success).toBe(false);
  });
});

describe('message, run, task, fileChange, permissionRequest schemas', () => {
  it('validates message with optional references', () => {
    const base = {
      id: UUID_V7,
      roomId: UUID_V7_2,
      authorType: 'user' as const,
      kind: 'chat' as const,
      text: 'Hello team',
      mentions: [UUID_V7],
      speak: false,
      createdAt: TS,
    };
    expect(message.safeParse(base).success).toBe(true);
    expect(
      message.safeParse({
        ...base,
        authorId: UUID_V7,
        replyToId: UUID_V7_2,
        runId: UUID_V7,
        taskId: UUID_V7,
        clientMsgId: 'c1',
      }).success,
    ).toBe(true);
    expect(message.safeParse({ ...base, authorType: 'admin' }).success).toBe(false);
    expect(message.safeParse({ ...base, authorId: 'bad-id' }).success).toBe(false);
  });

  it('enforces numeric boundaries on run', () => {
    const validRun = {
      id: UUID_V7,
      roomId: UUID_V7_2,
      commandMessageId: UUID_V7,
      startedBy: UUID_V7_2,
      status: 'running' as const,
      provider: 'ollama' as const,
      budgetTokens: 1,
      usedTokens: 0,
      costMicros: 0,
      activeMs: 0,
      startedAt: TS,
    };
    expect(run.safeParse(validRun).success).toBe(true);
    expect(run.safeParse({ ...validRun, endedAt: TS, stopReason: 'completed' }).success).toBe(true);
    expect(run.safeParse({ ...validRun, budgetTokens: 0 }).success).toBe(false);
    expect(run.safeParse({ ...validRun, budgetTokens: 10.5 }).success).toBe(false);
    expect(run.safeParse({ ...validRun, usedTokens: -1 }).success).toBe(false);
    expect(run.safeParse({ ...validRun, costMicros: -1 }).success).toBe(false);
    expect(run.safeParse({ ...validRun, activeMs: -1 }).success).toBe(false);
  });

  it('enforces attempt range 1..3 and non-empty title on task', () => {
    const validTask = {
      id: UUID_V7,
      runId: UUID_V7_2,
      title: 'Implement tests',
      brief: 'Add unit tests',
      acceptance: 'All tests pass',
      dependsOn: [],
      status: 'proposed' as const,
      attempt: 1,
    };
    expect(task.safeParse(validTask).success).toBe(true);
    expect(task.safeParse({ ...validTask, attempt: 3, assigneeBotId: UUID_V7, reviewerBotId: UUID_V7_2 }).success).toBe(
      true,
    );
    expect(task.safeParse({ ...validTask, attempt: 0 }).success).toBe(false);
    expect(task.safeParse({ ...validTask, attempt: 4 }).success).toBe(false);
    expect(task.safeParse({ ...validTask, attempt: 2.5 }).success).toBe(false);
    expect(task.safeParse({ ...validTask, title: '' }).success).toBe(false);
  });

  it('validates fileChange ops and optional hashes', () => {
    const valid = {
      id: UUID_V7,
      roomId: UUID_V7_2,
      runId: UUID_V7,
      taskId: UUID_V7_2,
      botId: UUID_V7,
      path: 'src/app.ts',
      op: 'modify' as const,
      createdAt: TS,
    };
    expect(fileChange.safeParse(valid).success).toBe(true);
    expect(fileChange.safeParse({ ...valid, beforeHash: 'aaa', afterHash: 'bbb', revertedAt: TS }).success).toBe(true);
    expect(fileChange.safeParse({ ...valid, path: '' }).success).toBe(false);
    expect(fileChange.safeParse({ ...valid, op: 'rename' }).success).toBe(false);
  });

  it('validates permissionRequest discriminated union for command and delete', () => {
    const base = {
      id: UUID_V7,
      roomId: UUID_V7_2,
      runId: UUID_V7,
      taskId: UUID_V7_2,
      botId: UUID_V7,
      cwd: '/repo',
      createdAt: TS,
    };
    expect(permissionRequest.safeParse({ ...base, kind: 'command', command: 'pnpm test' }).success).toBe(true);
    expect(permissionRequest.safeParse({ ...base, kind: 'delete', path: 'old.ts' }).success).toBe(true);
    expect(permissionRequest.safeParse({ ...base, kind: 'command', command: '' }).success).toBe(false);
    expect(permissionRequest.safeParse({ ...base, kind: 'delete', path: '' }).success).toBe(false);
    expect(permissionRequest.safeParse({ ...base, kind: 'command', path: 'x' }).success).toBe(false);
    expect(permissionRequest.safeParse({ ...base, cwd: '', kind: 'command', command: 'ls' }).success).toBe(false);
  });
});
