// The speech models the app may download. Pinned: URL, size and sha256 are fixed here, the renderer only says which language.
// alphacephei.com publishes no checksums, so the sha256 values are ours: computed once on 2026-12-09 from the files at these
// URLs (see docs/reports/ptt.md). A file that does not match is deleted and never unpacked.
import type { Locale } from '@agentlounge/shared';

export interface VoiceModel {
  lang: Locale;
  /** Folder name inside the zip and under <userData>/voice/models/. */
  name: string;
  url: string;
  /** Exact size of the zip. */
  zipBytes: number;
  sha256: string;
  /** Exact size of the unpacked files (sum of the entries). */
  diskBytes: number;
  /** Lower quality than the others: the UI shows a "beta" badge. */
  beta: boolean;
}

/** The only host models are fetched from, and the only scheme. */
export const MODEL_HOSTS = ['alphacephei.com'] as const;
export const MODEL_PROTOCOLS = ['https:'] as const;

export const VOICE_MODELS: readonly VoiceModel[] = [
  {
    lang: 'uz',
    name: 'vosk-model-small-uz-0.22',
    url: 'https://alphacephei.com/vosk/models/vosk-model-small-uz-0.22.zip',
    zipBytes: 51_061_189,
    sha256: 'ffb77328df64f222a3fac6e368e0baff9dc1258f11b6b5ca5deaa82e5f688e6a',
    diskBytes: 106_833_293,
    beta: false,
  },
  {
    lang: 'ru',
    name: 'vosk-model-small-ru-0.22',
    url: 'https://alphacephei.com/vosk/models/vosk-model-small-ru-0.22.zip',
    zipBytes: 46_236_750,
    sha256: '961d5ff98a17f4aa6de69864d0aa71fa5bac682301d2b5d17a3f24c5c99a46d4',
    diskBytes: 91_289_240,
    beta: true,
  },
  {
    lang: 'en',
    name: 'vosk-model-small-en-us-0.15',
    url: 'https://alphacephei.com/vosk/models/vosk-model-small-en-us-0.15.zip',
    zipBytes: 41_205_931,
    sha256: '30f26242c4eb449f948e42cb302dd7a686cb29a3423a8367f99ff41780942498',
    diskBytes: 70_898_967,
    beta: false,
  },
];

export const modelFor = (lang: Locale): VoiceModel => {
  const m = VOICE_MODELS.find((x) => x.lang === lang);
  if (!m) throw new Error(`no model for ${lang}`);
  return m;
};
