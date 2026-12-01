// Mirrors CONTRACT §4. Replace with `packages/shared` once it exists.
export type Locale = 'uz' | 'en' | 'ru';

export interface Room {
  id: string;
  ownerId: string;
  name: string;
  approvalMode: 'manual' | 'auto';
  isPaused: boolean;
}

export type BotStatus = 'idle' | 'thinking' | 'talking' | 'working' | 'reviewing' | 'blocked';

export interface Bot {
  id: string;
  roomId: string;
  name: string;
  role: string;
  instructions: string;
  model: string;
  tools: string[];
  isCoordinator: boolean;
  isEnabled: boolean;
  status: BotStatus;
}

export type MessageKind =
  | 'chat' | 'command' | 'plan' | 'claim' | 'result' | 'review' | 'voice_transcript' | 'system';

export interface Message {
  id: string;
  roomId: string;
  authorType: 'user' | 'bot' | 'system';
  authorId?: string;
  kind: MessageKind;
  text: string;
  replyToId?: string;
  mentions: string[];
  runId?: string;
  taskId?: string;
  speak: boolean;
  clientMsgId?: string;
  createdAt: string;
}

export type RunStatus =
  | 'planning' | 'awaiting_approval' | 'running' | 'summarizing' | 'done' | 'paused' | 'failed' | 'cancelled';

export interface Run {
  id: string;
  roomId: string;
  commandMessageId: string;
  startedBy: string;
  status: RunStatus;
  budgetTokens: number;
  usedTokens: number;
  costMicros: number;
  startedAt: string;
  endedAt?: string;
  stopReason?: string;
  /** Not in the contract yet: execution time so far, so the time limit survives a restart. */
  activeMs: number;
}

export type TaskStatus =
  | 'proposed' | 'claimed' | 'running' | 'review' | 'done' | 'failed' | 'blocked' | 'cancelled';

export interface Task {
  id: string;
  runId: string;
  title: string;
  brief: string;
  acceptance: string;
  dependsOn: string[];
  assigneeBotId?: string;
  reviewerBotId?: string;
  status: TaskStatus;
  attempt: number;
}

export interface Artifact {
  id: string;
  roomId: string;
  runId: string;
  taskId: string;
  name: string;
  mime: string;
  version: number;
  createdByBotId: string;
}

export const TERMINAL_RUN: readonly RunStatus[] = ['done', 'failed', 'cancelled'];
export const TERMINAL_TASK: readonly TaskStatus[] = ['done', 'failed', 'blocked', 'cancelled'];
