// Voice failures as the IPC layer wants them: a code and a reason the renderer turns into a sentence in the user's language.
import type { AgentErrorReason } from '@agentlounge/shared';
import { AgentError } from '../agents/manager.js';

export type VoiceReason = Extract<AgentErrorReason, `voice_${string}`>;

/** An AgentError carrying a voice reason; the message is a short English technical hint (never recognised text). */
export class VoiceError extends AgentError {
  constructor(
    readonly voiceReason: VoiceReason,
    message: string,
  ) {
    super(
      voiceReason === 'voice_busy' ? 'conflict' : voiceReason === 'voice_failed' ? 'internal' : 'validation',
      message,
      voiceReason,
    );
  }
}
