// Voice input in main: which models are installed, the one running download, and one recording at a time turned into text.
// The audio buffer is held only for the duration of the call and zeroed afterwards; the recognised text is returned to the
// page and never written to the log (only its length).
import {
  VOICE_MAX_BYTES,
  VOICE_MIN_BYTES,
  type Locale,
  type VoiceDownloadState,
  type VoiceStatus,
} from '@agentlounge/shared';
import type { Logger } from '../log.js';
import { VOICE_MODELS, modelFor, type VoiceModel } from './catalog.js';
import { DownloadAborted, downloadModel, type DownloadOptions } from './download.js';
import { VoiceError } from './errors.js';
import { cleanStale, isInstalled, modelPath, removeModel } from './models.js';
import type { SttEngine } from './sttProcess.js';

export interface VoiceServiceOptions {
  /** <userData>/voice */
  root: string;
  /** Is libvosk part of this build? */
  hasEngine: () => boolean;
  stt: SttEngine;
  log?: Pick<Logger, 'info' | 'warn' | 'error'>;
  /** Replaced in tests. */
  download?: (o: DownloadOptions) => Promise<void>;
  models?: readonly VoiceModel[];
  now?: () => number;
}

export class VoiceService {
  private readonly models: readonly VoiceModel[];
  private readonly download: (o: DownloadOptions) => Promise<void>;
  private readonly now: () => number;
  private current: { state: VoiceDownloadState; abort: AbortController } | null = null;
  private last: VoiceDownloadState | null = null;
  private busy = false;

  constructor(private readonly opts: VoiceServiceOptions) {
    this.models = opts.models ?? VOICE_MODELS;
    this.download = opts.download ?? downloadModel;
    this.now = opts.now ?? Date.now;
  }

  /** Called once at start: removes what an interrupted download left behind. */
  async init(): Promise<void> {
    try {
      await cleanStale(this.opts.root);
    } catch {
      this.opts.log?.warn('voice', 'cleanup of old download files failed');
    }
  }

  async status(): Promise<VoiceStatus> {
    return {
      engine: this.opts.hasEngine(),
      langs: await Promise.all(
        this.models.map(async (m) => ({
          lang: m.lang,
          installed: await isInstalled(this.opts.root, m),
          zipBytes: m.zipBytes,
          diskBytes: m.diskBytes,
          beta: m.beta,
        })),
      ),
      download: this.current ? { ...this.current.state } : this.last ? { ...this.last } : null,
    };
  }

  /** Starts a download in the background (progress through `status`). Only one at a time. */
  startDownload(lang: Locale): void {
    if (this.current) throw new VoiceError('voice_busy', 'a model is already downloading');
    const model = this.model(lang);
    const abort = new AbortController();
    const state: VoiceDownloadState = { lang, state: 'running', receivedBytes: 0, totalBytes: model.zipBytes };
    this.current = { state, abort };
    this.last = null;
    this.opts.log?.info('voice', `download ${lang} start`);
    void this.download({
      model,
      root: this.opts.root,
      signal: abort.signal,
      onProgress: (n) => {
        state.receivedBytes = n;
      },
    })
      .then(() => {
        this.last = { ...state, state: 'done', receivedBytes: model.zipBytes };
        this.opts.log?.info('voice', `download ${lang} ok`);
      })
      .catch((e: unknown) => {
        if (e instanceof DownloadAborted) {
          this.last = { ...state, state: 'cancelled' };
          this.opts.log?.info('voice', `download ${lang} cancelled`);
          return;
        }
        const reason = e instanceof VoiceError ? e.voiceReason : 'voice_download_failed';
        this.last = { ...state, state: 'error', error: reason };
        this.opts.log?.warn('voice', `download ${lang} failed: ${reason}`);
      })
      .finally(() => {
        this.current = null;
      });
  }

  cancelDownload(): void {
    this.current?.abort.abort();
  }

  async remove(lang: Locale): Promise<void> {
    if (this.current?.state.lang === lang) throw new VoiceError('voice_busy', 'this model is downloading');
    if (this.busy) throw new VoiceError('voice_busy', 'a recording is being recognised');
    await removeModel(this.opts.root, this.model(lang));
    this.last = null;
    this.opts.log?.info('voice', `model ${lang} removed`);
  }

  async transcribe(lang: Locale, pcm: Uint8Array): Promise<{ text: string }> {
    try {
      if (!this.opts.hasEngine())
        throw new VoiceError('voice_engine_missing', 'the speech engine is not part of this build');
      if (pcm.byteLength % 2 !== 0) throw new VoiceError('voice_failed', 'the audio is not 16-bit');
      if (pcm.byteLength < VOICE_MIN_BYTES) throw new VoiceError('voice_too_short', 'the recording is too short');
      if (pcm.byteLength > VOICE_MAX_BYTES) throw new VoiceError('voice_too_long', 'the recording is too long');
      const model = this.model(lang);
      if (!(await isInstalled(this.opts.root, model)))
        throw new VoiceError('voice_model_missing', 'the language model is not installed');
      if (this.busy) throw new VoiceError('voice_busy', 'another recording is being recognised');
      this.busy = true;
      const started = this.now();
      try {
        const text = (await this.opts.stt.transcribe({ modelPath: modelPath(this.opts.root, model), pcm })).trim();
        this.opts.log?.info(
          'voice',
          `transcribe lang=${lang} audioMs=${Math.round(pcm.byteLength / 32)} tookMs=${this.now() - started} chars=${text.length}`,
        );
        return { text };
      } finally {
        this.busy = false;
      }
    } catch (e) {
      const reason = e instanceof VoiceError ? e.voiceReason : 'voice_failed';
      this.opts.log?.warn('voice', `transcribe failed: ${reason}`);
      throw e instanceof VoiceError ? e : new VoiceError('voice_failed', 'recognition failed');
    } finally {
      pcm.fill(0);
    }
  }

  dispose(): void {
    this.current?.abort.abort();
    this.opts.stt.dispose();
  }

  private model(lang: Locale): VoiceModel {
    const m = this.models.find((x) => x.lang === lang) ?? modelFor(lang);
    return m;
  }
}
