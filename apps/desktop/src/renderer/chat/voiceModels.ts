// What the page knows about the speech models: which are installed, the running download (polled), and the consent dialog
// that must be agreed to before anything is fetched.
import type { Locale, VoiceStatus } from '@agentlounge/shared';
import { REASONS, type VoiceClock, type VoiceErrorKey, type VoiceState, type VoiceView } from './voiceTypes';
import type { Bridge } from '../ipc/bridge';

export class VoiceModels {
  status: VoiceStatus | null = null;
  private poll: unknown;
  private asking = false;

  constructor(
    private readonly bridge: Pick<Bridge, 'invoke'>,
    private readonly view: Pick<VoiceView, 'askDownload'>,
    private readonly clock: VoiceClock,
    /** The status changed: pick the resting state again and redraw. */
    private readonly changed: () => void,
    /** A download ended badly. */
    private readonly failed: (key: VoiceErrorKey) => void,
  ) {}

  async refresh(): Promise<void> {
    const r = await this.bridge.invoke('voice.status', {});
    if (r.ok) this.status = r.data;
    this.changed();
    if (this.status?.download?.state === 'running') this.startPolling();
  }

  info(lang: Locale): VoiceStatus['langs'][number] | undefined {
    return this.status?.langs.find((x) => x.lang === lang);
  }

  /** The state when nothing is being recorded. */
  resting(lang: Locale): VoiceState {
    if (!this.status?.engine) return 'unavailable';
    if (this.status.download?.state === 'running') return 'downloading';
    return this.info(lang)?.installed ? 'ready' : 'no-model';
  }

  progress(): number {
    const d = this.status?.download;
    return d && d.state === 'running' && d.totalBytes > 0 ? Math.min(1, d.receivedBytes / d.totalBytes) : 0;
  }

  private startPolling(): void {
    if (this.poll) return;
    const every = this.clock.setInterval ?? setInterval;
    this.poll = every(() => {
      void this.bridge.invoke('voice.status', {}).then((r) => {
        if (!r.ok) return;
        this.status = r.data;
        const dl = r.data.download;
        if (dl?.state !== 'running') this.stop();
        if (dl?.state === 'error') this.failed(REASONS[dl.error ?? ''] ?? 'download-failed');
        else this.changed();
      });
    }, 500);
  }

  stop(): void {
    if (this.poll) (this.clock.clearInterval ?? ((x) => clearInterval(x as never)))(this.poll);
    this.poll = undefined;
  }

  async cancel(): Promise<void> {
    await this.bridge.invoke('voice.cancelDownload', {});
  }

  /** The consent dialog for `lang` and, if agreed, the download. */
  async offer(lang: Locale): Promise<void> {
    const info = this.info(lang);
    if (this.asking || !info) return;
    this.asking = true;
    try {
      if (!(await this.view.askDownload(info))) return;
      const r = await this.bridge.invoke('voice.download', { lang });
      if (!r.ok) {
        this.failed(REASONS[r.error.reason ?? ''] ?? 'download-failed');
        return;
      }
      await this.refresh();
      this.startPolling();
    } finally {
      this.asking = false;
    }
  }
}
