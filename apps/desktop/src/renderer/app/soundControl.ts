// One switch for the sound cues, two controls: the checkbox in the ⋯ menu and the speaker button in the chat. Both show the
// same state, either one switches it, and switching it on plays one test cue (inside the click, so the browser lets it sound).
import { t } from '../i18n';
import type { SoundPlayer } from './sound';

export interface SoundButtonLike {
  title: string;
  innerHTML: string;
  setAttribute(name: string, value: string): void;
}

export interface SoundControlParts {
  player: Pick<SoundPlayer, 'setEnabled' | 'isEnabled' | 'prime' | 'play'>;
  menuBox: { checked: boolean };
  chatBtn: SoundButtonLike;
  /** Saves the setting (`settings.set`). Called only for a change the user made. */
  persist: (enabled: boolean) => void;
}

export interface SoundControl {
  /** `user: true` = the person clicked (saves, and plays the test cue when turned on). `false` = the saved value at start. */
  setSounds(enabled: boolean, user: boolean): void;
  /** Redraws labels after a language change. */
  relabel(): void;
  enabled(): boolean;
}

// Static markup (no user text): a speaker, with waves when on and a cross when off.
const SPEAKER = '<path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/>';
export const ICON_ON = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">${SPEAKER}<path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
export const ICON_OFF = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">${SPEAKER}<path d="M16 9l5 6m0-6l-5 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;

export function createSoundControl(parts: SoundControlParts): SoundControl {
  const { player, menuBox, chatBtn, persist } = parts;

  function paint(): void {
    const on = player.isEnabled();
    menuBox.checked = on;
    chatBtn.setAttribute('aria-pressed', String(on));
    chatBtn.setAttribute('aria-label', t('menu.sounds'));
    chatBtn.title = `${t('menu.sounds')}: ${t(on ? 'sound.on' : 'sound.off')}`;
    chatBtn.innerHTML = on ? ICON_ON : ICON_OFF;
  }

  return {
    setSounds(enabled, user) {
      player.setEnabled(enabled);
      if (user && enabled) {
        player.prime(); // create and resume the AudioContext synchronously, inside the click
        player.play('test');
      }
      paint();
      if (user) persist(enabled);
    },
    relabel: paint,
    enabled: () => player.isEnabled(),
  };
}
