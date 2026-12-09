// The recording limits the page uses. The same numbers live in packages/shared/src/voice.ts (main enforces them);
// they are repeated here because the page may only import TYPES from @agentlounge/shared (a value import would bundle zod).
// test/voice-controller.test.ts checks that the two copies agree.
export const VOICE_SAMPLE_RATE = 16_000;
export const VOICE_MIN_MS = 400;
export const VOICE_MAX_MS = 60_000;
export const VOICE_MAX_BYTES = (VOICE_MAX_MS / 1000) * VOICE_SAMPLE_RATE * 2;
