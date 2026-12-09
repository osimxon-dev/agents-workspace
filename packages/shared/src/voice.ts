// Push-to-talk voice input: constants and shapes shared by main and renderer. The audio itself never leaves the machine:
// the renderer records 16 kHz mono 16-bit PCM in memory, main hands it to a separate speech process, only text comes back.
import { z } from 'zod';
import { locale } from './models.js';

/** What the models expect: Vosk small is a 16 kHz model. */
export const VOICE_SAMPLE_RATE = 16_000;
const BYTES_PER_SECOND = VOICE_SAMPLE_RATE * 2;
/** A press shorter than this is an accidental tap: nothing is recognised. */
export const VOICE_MIN_MS = 400;
/** The longest recording. Main refuses more than this, whatever the page sends. */
export const VOICE_MAX_MS = 60_000;
export const VOICE_MIN_BYTES = (VOICE_MIN_MS / 1000) * BYTES_PER_SECOND;
export const VOICE_MAX_BYTES = (VOICE_MAX_MS / 1000) * BYTES_PER_SECOND;

/** Little-endian signed 16-bit samples. A typed array: it crosses the IPC boundary as a binary copy. */
export const voicePcm = z.custom<Uint8Array>((v) => v instanceof Uint8Array, 'pcm must be a Uint8Array');

export const voiceLangInfo = z.object({
  lang: locale,
  installed: z.boolean(),
  /** Size of the download. */
  zipBytes: z.number(),
  /** Size on disk once unpacked. */
  diskBytes: z.number(),
  /** Quality is lower than for the other languages (Russian): the UI says so. */
  beta: z.boolean(),
});

export const voiceDownloadState = z.object({
  lang: locale,
  state: z.enum(['running', 'done', 'error', 'cancelled']),
  receivedBytes: z.number(),
  totalBytes: z.number(),
  /** The reason code of an error (`voice_download_failed`, `voice_model_corrupt`, ...), never free text from the network. */
  error: z.string().optional(),
});

export const voiceStatus = z.object({
  /** false: the speech library is not part of this build (development build, other platform). */
  engine: z.boolean(),
  langs: z.array(voiceLangInfo),
  download: voiceDownloadState.nullable(),
});

export type VoiceLangInfo = z.infer<typeof voiceLangInfo>;
export type VoiceDownloadState = z.infer<typeof voiceDownloadState>;
export type VoiceStatus = z.infer<typeof voiceStatus>;
