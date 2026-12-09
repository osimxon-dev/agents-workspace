// The voice commands of the IPC contract: strict inputs, the 60 s ceiling on a recording, optional settings.
import { describe, expect, it } from 'vitest';
import {
  agentCommands,
  agentErrorReason,
  VOICE_MAX_BYTES,
  VOICE_MAX_MS,
  VOICE_MIN_BYTES,
  VOICE_MIN_MS,
  VOICE_SAMPLE_RATE,
  voiceStatus,
} from '../src/index.js';

describe('voice contract', () => {
  it('the limits are 16 kHz 16-bit mono, 0.4 s to 60 s', () => {
    expect(VOICE_SAMPLE_RATE).toBe(16_000);
    expect(VOICE_MIN_MS).toBe(400);
    expect(VOICE_MAX_MS).toBe(60_000);
    expect(VOICE_MIN_BYTES).toBe(12_800);
    expect(VOICE_MAX_BYTES).toBe(1_920_000);
  });

  it('voice.transcribe takes a language and bytes, nothing else, and nothing over 60 s', () => {
    const { input } = agentCommands['voice.transcribe'];
    expect(input.safeParse({ lang: 'uz', pcm: new Uint8Array(100) }).success).toBe(true);
    expect(input.safeParse({ lang: 'uz', pcm: new Uint8Array(VOICE_MAX_BYTES) }).success).toBe(true);
    expect(input.safeParse({ lang: 'uz', pcm: new Uint8Array(VOICE_MAX_BYTES + 1) }).success).toBe(false);
    expect(input.safeParse({ lang: 'de', pcm: new Uint8Array(100) }).success).toBe(false);
    expect(input.safeParse({ lang: 'uz', pcm: 'text' }).success).toBe(false);
    expect(input.safeParse({ lang: 'uz', pcm: [1, 2, 3] }).success).toBe(false);
    expect(input.safeParse({ lang: 'uz', pcm: new Uint8Array(100), url: 'x' }).success).toBe(false);
  });

  it('download and remove take only a language; status and cancel take nothing', () => {
    for (const c of ['voice.download', 'voice.remove'] as const) {
      expect(agentCommands[c].input.safeParse({ lang: 'ru' }).success).toBe(true);
      expect(agentCommands[c].input.safeParse({ lang: 'ru', url: 'https://evil.example/x.zip' }).success).toBe(false);
      expect(agentCommands[c].input.safeParse({}).success).toBe(false);
    }
    for (const c of ['voice.status', 'voice.cancelDownload'] as const) {
      expect(agentCommands[c].input.safeParse({}).success).toBe(true);
      expect(agentCommands[c].input.safeParse({ x: 1 }).success).toBe(false);
    }
  });

  it('the status shape: engine flag, the languages, an optional running download', () => {
    const lang = { lang: 'uz', installed: false, zipBytes: 1, diskBytes: 2, beta: false };
    expect(voiceStatus.safeParse({ engine: true, langs: [lang], download: null }).success).toBe(true);
    const dl = { lang: 'uz', state: 'running', receivedBytes: 1, totalBytes: 2 };
    expect(voiceStatus.safeParse({ engine: false, langs: [lang], download: dl }).success).toBe(true);
    expect(voiceStatus.safeParse({ engine: true, langs: [lang], download: { ...dl, state: 'paused' } }).success).toBe(
      false,
    );
  });

  it('the voice settings are optional, and only valid ones are accepted', () => {
    const set = agentCommands['settings.set'].input;
    expect(set.safeParse({}).success).toBe(true);
    expect(set.safeParse({ voiceLang: 'ru', voiceAutoSend: false }).success).toBe(true);
    expect(set.safeParse({ voiceLang: 'xx' }).success).toBe(false);
    expect(set.safeParse({ voiceAutoSend: 'yes' }).success).toBe(false);
    const get = agentCommands['settings.get'].output;
    expect(get.safeParse({ locale: 'uz', skipPermissions: false, permissionMode: 'default' }).success).toBe(true);
  });

  it('every voice failure has a reason the page can turn into a sentence', () => {
    for (const r of [
      'engine_missing',
      'model_missing',
      'busy',
      'failed',
      'download_failed',
      'model_corrupt',
      'no_space',
      'too_short',
      'too_long',
    ])
      expect(agentErrorReason.safeParse(`voice_${r}`).success, r).toBe(true);
  });
});
