// Push-to-talk logic without any DOM: the state machine and the press, release and cancel rules. The page code
// (voiceView.ts) feeds it pointer, key and focus events and draws what it reports; models and downloads are voiceModels.ts.
import type { Locale } from '@agentlounge/shared';
import { VOICE_MAX_MS } from './voiceLimits';
import { deliver } from './voiceDeliver';
import { VoiceModels } from './voiceModels';
import { VoiceSettings } from './voiceSettings';
import { clockOf, isBusy, micErrorKey } from './voiceTypes';
import type { CaptureHandle, VoiceDeps, VoiceErrorKey, VoiceHint, VoiceSnapshot, VoiceState } from './voiceTypes';

const WARN_AT_MS = VOICE_MAX_MS - 10_000;
const ERROR_SHOWN_MS = 6000;

export class VoiceController {
  private state: VoiceState = 'unavailable';
  readonly models: VoiceModels;
  private readonly cfg: VoiceSettings;
  private hint: VoiceHint | null = null;
  private error: VoiceErrorKey | null = null;
  private level = 0;
  private startedAt = 0;
  private held = false;
  private capture: CaptureHandle | null = null;
  private tick: unknown;
  private errorTimer: unknown;
  private readonly clk: ReturnType<typeof clockOf>;

  constructor(private readonly d: VoiceDeps) {
    this.clk = clockOf(d);
    this.cfg = new VoiceSettings(d.bridge);
    this.models = new VoiceModels(
      d.bridge,
      d.view,
      d,
      () => this.settle(),
      (key) => this.fail(key),
    );
  }

  async load(uiLocale: Locale): Promise<void> {
    await this.cfg.load(uiLocale);
    await this.models.refresh();
  }

  /** The interface language changed (the voice language follows it until the person picks one), they picked a language, or auto-send. */
  configure(p: { uiLocale?: Locale; lang?: Locale; autoSend?: boolean }): void {
    if (p.lang && isBusy(this.state)) return;
    if (p.uiLocale) this.cfg.uiLocale = p.uiLocale;
    if (p.lang) this.cfg.chooseLang(p.lang);
    if (p.autoSend !== undefined) this.cfg.setAutoSend(p.autoSend);
    this.settle();
  }

  snapshot(): VoiceSnapshot {
    return {
      state: this.state,
      lang: this.cfg.lang,
      beta: this.models.info(this.cfg.lang)?.beta ?? this.cfg.lang === 'ru',
      level: this.level,
      elapsedMs: this.state === 'listening' ? this.clk.now() - this.startedAt : 0,
      hint: this.hint,
      error: this.error,
      progress: this.models.progress(),
      autoSend: this.cfg.autoSend,
    };
  }

  /** Back to the resting state for what is known. Unless `force`, never interrupts a recording or a recognition. */
  private settle(force = false): void {
    if (force || !isBusy(this.state)) this.state = this.models.resting(this.cfg.lang);
    this.paint();
  }

  private paint(): void {
    this.d.view.render(this.snapshot());
  }

  press(): void {
    if (this.state === 'error') this.settle();
    if (this.state === 'no-model') {
      void this.models.offer(this.cfg.lang);
      return;
    }
    if (this.state !== 'ready') return;
    this.held = true;
    this.hint = null;
    this.error = null;
    this.level = 0;
    this.state = 'starting';
    this.paint();
    this.d
      .startCapture((rms) => {
        this.level = Math.min(1, rms * 8);
        if (this.state === 'listening') this.paint();
      })
      .then((handle) => {
        if (!this.held) {
          handle.cancel(); // let go before the microphone was open: nothing to say
          this.settle(true);
          return;
        }
        this.capture = handle;
        this.state = 'listening';
        this.startedAt = this.clk.now();
        this.d.view.announce('listening');
        this.tick = this.clk.setInterval(() => this.onTick(), 200);
        this.paint();
      })
      .catch((e: unknown) => this.fail(micErrorKey(e instanceof Error ? e.name : '')));
  }

  release(): void {
    if (!this.held) return;
    this.held = false;
    if (this.state === 'listening') void this.finish();
    // `starting`: the capture callback sees `held === false` and gives up by itself.
  }

  cancel(): void {
    if (!this.held && this.state !== 'listening') return;
    this.held = false;
    if (this.state !== 'listening') return;
    this.drop();
    this.d.view.announce('cancelled');
    this.settle(true);
  }

  private drop(): void {
    this.stopTick();
    this.capture?.cancel();
    this.capture = null;
  }

  private onTick(): void {
    const elapsed = this.clk.now() - this.startedAt;
    if (elapsed >= VOICE_MAX_MS) {
      this.held = false;
      this.hint = 'limit';
      void this.finish();
      return;
    }
    this.hint = elapsed >= WARN_AT_MS ? 'warn-limit' : null;
    this.paint();
  }

  private stopTick(): void {
    if (this.tick) this.clk.clearInterval(this.tick);
    this.tick = undefined;
  }

  private async finish(): Promise<void> {
    const cap = this.capture;
    this.capture = null;
    this.stopTick();
    if (!cap) return;
    const limitHit = this.hint === 'limit';
    let rec: Awaited<ReturnType<CaptureHandle['stop']>>;
    try {
      rec = await cap.stop();
    } catch {
      this.fail('mic-failed');
      return;
    }
    this.level = 0;
    const onSend = (): void => {
      this.state = 'transcribing';
      this.paint();
    };
    const out = await deliver(this.d, this.cfg.lang, rec, { limitHit, autoSend: this.cfg.autoSend, onSend });
    if (out.error) {
      this.fail(out.error);
      if (out.refreshModels) void this.models.refresh();
      return;
    }
    this.hint = out.hint;
    this.settle(true);
  }

  private fail(key: VoiceErrorKey): void {
    this.drop();
    this.held = false;
    this.error = key;
    this.state = 'error';
    this.paint();
    this.clk.clearTimeout(this.errorTimer);
    this.errorTimer = this.clk.setTimeout(() => {
      this.errorTimer = undefined;
      if (this.state !== 'error') return;
      this.error = null;
      this.settle();
    }, ERROR_SHOWN_MS);
  }

  dispose(): void {
    this.cancel();
    this.models.stop();
    this.clk.clearTimeout(this.errorTimer);
  }
}
