// The two saved voice settings and the language rule: the voice language follows the interface language until the
// person picks one on the button; auto-send is off until they turn it on in the menu.
import type { Locale } from '@agentlounge/shared';
import type { Bridge } from '../ipc/bridge';

export class VoiceSettings {
  uiLocale: Locale = 'uz';
  autoSend = false;
  private chosen: Locale | undefined;

  constructor(private readonly bridge: Pick<Bridge, 'invoke'>) {}

  get lang(): Locale {
    return this.chosen ?? this.uiLocale;
  }

  async load(uiLocale: Locale): Promise<void> {
    this.uiLocale = uiLocale;
    const s = await this.bridge.invoke('settings.get', {});
    if (s.ok) {
      this.chosen = s.data.voiceLang;
      this.autoSend = s.data.voiceAutoSend ?? false;
    }
  }

  chooseLang(l: Locale): void {
    this.chosen = l;
    void this.bridge.invoke('settings.set', { voiceLang: l });
  }

  setAutoSend(on: boolean): void {
    this.autoSend = on;
    void this.bridge.invoke('settings.set', { voiceAutoSend: on });
  }
}
