// What happens to a finished recording: it is sent to main, the text goes into the chat box, and maybe the form is sent.
import type { Locale } from '@agentlounge/shared';
import { VOICE_MIN_MS } from './voiceLimits';
import {
  REASONS,
  SILENCE_RMS,
  type CaptureResult,
  type VoiceDeps,
  type VoiceErrorKey,
  type VoiceHint,
} from './voiceTypes';

export interface Delivery {
  hint: VoiceHint | null;
  error: VoiceErrorKey | null;
  /** The model turned out to be missing: ask main again which models exist. */
  refreshModels: boolean;
}

export async function deliver(
  d: Pick<VoiceDeps, 'bridge' | 'view'>,
  lang: Locale,
  rec: CaptureResult,
  /** `onSend` runs right before the recording goes to main (the page shows "transcribing"). */
  opts: { limitHit: boolean; autoSend: boolean; onSend: () => void },
): Promise<Delivery> {
  const done = (hint: VoiceHint | null, error: VoiceErrorKey | null = null, refreshModels = false): Delivery => ({
    hint,
    error,
    refreshModels,
  });
  // A tap, or a recording that never rose above silence, is not worth sending.
  if (rec.ms < VOICE_MIN_MS || rec.peak < SILENCE_RMS) {
    rec.pcm.fill(0);
    return done(rec.ms < VOICE_MIN_MS ? 'too-short' : 'no-speech');
  }
  opts.onSend();
  const r = await d.bridge.invoke('voice.transcribe', { lang, pcm: rec.pcm });
  rec.pcm.fill(0);
  if (!r.ok) {
    const reason = r.error.reason;
    if (reason === 'voice_too_short') return done('too-short');
    if (reason === 'voice_too_long') return done('limit');
    return done(null, REASONS[reason ?? ''] ?? 'engine-crash', reason === 'voice_model_missing');
  }
  const text = r.data.text.trim();
  if (!text) return done('no-speech');
  const put = d.view.insert(text);
  if (put.inserted) d.view.announce('inserted');
  // Never auto-send in plan mode (it opens a plan), nor when the text was cut: recognition is not exact.
  if (put.inserted && !put.truncated && opts.autoSend && d.view.mode() === 'chat') d.view.submit();
  return done(!put.inserted || put.truncated ? 'partial' : opts.limitHit ? 'limit' : 'inserted');
}
