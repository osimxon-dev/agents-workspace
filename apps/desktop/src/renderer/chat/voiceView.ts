// The push-to-talk button next to the chat box: draws the controller's state and turns pointer, key and focus events into
// press / release / cancel. All decisions are in voiceController.ts; this file only touches the page.
import type { Locale } from '@agentlounge/shared';
import type { Bridge } from '../ipc/bridge';
import { getLocale, t } from '../i18n';
import { startMicCapture } from './voiceCapture';
import { VoiceController } from './voiceController';
import type { StartCapture, VoiceHint, VoiceSnapshot, VoiceView } from './voiceTypes';
import { insertDictation } from './voiceInsert';

export interface VoiceHandle {
  /** Reads the settings and model status. Call after the locale is set. */
  load(): Promise<void>;
  /** After a language change: redraw every text. */
  relabel(): void;
}

const NAMES: Record<Locale, string> = { uz: 'O‘zbek', en: 'English', ru: 'Русский' };
const MIC =
  '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 14a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v5a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2z" fill="currentColor"/></svg>';
const mb = (bytes: number): string => String(Math.round(bytes / 1_000_000));

export function mountVoice(
  root: HTMLElement,
  bridge: Bridge,
  form: HTMLFormElement,
  textarea: HTMLTextAreaElement,
  announce: (msg: string) => void,
  startCapture: StartCapture = startMicCapture,
): VoiceHandle {
  const box = root.querySelector<HTMLElement>('[data-voice]')!;
  const mic = box.querySelector<HTMLButtonElement>('[data-voice-mic]')!;
  const langSel = box.querySelector<HTMLSelectElement>('[data-voice-lang]')!;
  const meter = box.querySelector<HTMLMeterElement>('[data-voice-meter]')!;
  const note = box.querySelector<HTMLElement>('[data-voice-note]')!;
  const cancelDl = box.querySelector<HTMLButtonElement>('[data-voice-cancel]')!;
  const dialog = document.querySelector<HTMLDialogElement>('#voice-dialog')!;
  const autoBox = document.querySelector<HTMLInputElement>('#menu-voice-autosend');
  const autoLabel = document.querySelector<HTMLElement>('#menu-voice-autosend-label');
  mic.innerHTML = MIC;
  let last: VoiceSnapshot | null = null;

  const view: VoiceView = {
    render(s) {
      last = s;
      paint(s);
    },
    insert(text) {
      const r = insertDictation(
        textarea.value,
        textarea.selectionStart,
        textarea.selectionEnd,
        text,
        textarea.maxLength > 0 ? textarea.maxLength : 20_000,
      );
      if (!r) return { inserted: false, truncated: false };
      textarea.value = r.value;
      textarea.setSelectionRange(r.caret, r.caret);
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
      textarea.focus();
      return { inserted: true, truncated: r.truncated };
    },
    submit() {
      form.requestSubmit();
    },
    announce(key) {
      announce(t(`voice.live.${key}`));
    },
    mode() {
      return form.querySelector<HTMLInputElement>('input[name="mode"]:checked')?.value === 'command'
        ? 'command'
        : 'chat';
    },
    askDownload(info) {
      dialog.querySelector<HTMLElement>('[data-vd-title]')!.textContent = t('voice.dialog.title');
      dialog.querySelector<HTMLElement>('[data-vd-body]')!.textContent = t('voice.dialog.body', {
        lang: NAMES[info.lang],
        zip: mb(info.zipBytes),
        disk: mb(info.diskBytes),
      });
      const beta = dialog.querySelector<HTMLElement>('[data-vd-beta]')!;
      beta.textContent = t('voice.dialog.beta');
      beta.hidden = !info.beta;
      dialog.querySelector<HTMLElement>('[data-vd-cancel]')!.textContent = t('voice.dialog.cancel');
      dialog.querySelector<HTMLElement>('[data-vd-ok]')!.textContent = t('voice.dialog.download');
      return new Promise<boolean>((resolve) => {
        dialog.returnValue = '';
        dialog.addEventListener('close', () => resolve(dialog.returnValue === 'ok'), { once: true });
        dialog.showModal();
      });
    },
  };
  const controller = new VoiceController({ bridge, startCapture, view });

  dialog.querySelector('[data-vd-ok]')!.addEventListener('click', () => dialog.close('ok'));
  dialog.querySelector('[data-vd-cancel]')!.addEventListener('click', () => dialog.close('cancel'));

  const hintText = (h: VoiceHint, s: VoiceSnapshot): string =>
    t(`voice.hint.${h}`, { s: String(Math.max(0, Math.ceil((60_000 - s.elapsedMs) / 1000))) });

  function paint(s: VoiceSnapshot): void {
    box.hidden = false;
    langSel.value = s.lang;
    langSel.disabled = ['starting', 'listening', 'transcribing', 'downloading'].includes(s.state);
    langSel.setAttribute('aria-label', t('voice.lang.label'));
    mic.dataset['state'] = s.state;
    mic.disabled = s.state === 'unavailable' || s.state === 'downloading' || s.state === 'transcribing';
    mic.setAttribute('aria-pressed', String(s.state === 'listening'));
    const label = t(`voice.mic.${s.state}`);
    mic.setAttribute('aria-label', label);
    mic.title = s.beta ? `${label} (${t('voice.beta')})` : label;
    meter.hidden = s.state !== 'listening';
    meter.value = s.state === 'listening' ? s.level : 0;
    cancelDl.hidden = s.state !== 'downloading';
    cancelDl.textContent = t('voice.cancel');
    let text = '';
    if (s.state === 'listening')
      text =
        s.hint === 'warn-limit'
          ? hintText('warn-limit', s)
          : `${t('voice.note.listening')} ${Math.floor(s.elapsedMs / 1000)} s`;
    else if (s.state === 'transcribing') text = t('voice.note.transcribing');
    else if (s.state === 'downloading')
      text = t('voice.note.downloading', { pct: String(Math.round(s.progress * 100)) });
    else if (s.state === 'error' && s.error) text = t(`voice.err.${s.error}`);
    else if (s.hint) text = hintText(s.hint, s);
    else if (s.state === 'no-model') text = t('voice.note.no-model');
    else if (s.state === 'unavailable') text = t('voice.note.unavailable');
    note.textContent = text;
    note.dataset['kind'] = s.state === 'error' ? 'error' : 'info';
    if (autoBox) autoBox.checked = s.autoSend;
  }

  // ---- pointer ----
  mic.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || mic.disabled) return;
    e.preventDefault(); // keep focus where it is; no text selection or drag
    try {
      mic.setPointerCapture(e.pointerId); // the release counts even if the pointer slides off the button
    } catch {
      /* not capturable (synthetic event): the window-level listeners below still end it */
    }
    controller.press();
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    mic.addEventListener(type, () => controller.release());
  // A held-down pointer that ends outside the window, or a press that never gets its "up".
  window.addEventListener('pointerup', () => controller.release());
  // ---- keyboard: hold Space or Enter on the focused button ----
  mic.addEventListener('keydown', (e) => {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    if (!e.repeat) controller.press();
  });
  mic.addEventListener('keyup', (e) => {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    controller.release();
  });
  mic.addEventListener('click', (e) => e.preventDefault()); // pressing is handled above; a click must not "press" twice
  // ---- anything that should throw the recording away ----
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') controller.cancel();
  });
  window.addEventListener('blur', () => controller.cancel());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') controller.cancel();
  });

  langSel.addEventListener('change', () => controller.configure({ lang: langSel.value as Locale }));
  cancelDl.addEventListener('click', () => void controller.models.cancel());
  autoBox?.addEventListener('change', () => controller.configure({ autoSend: autoBox.checked }));

  return {
    load: () => controller.load(getLocale()),
    relabel() {
      if (autoLabel) autoLabel.textContent = t('menu.voiceAutosend');
      controller.configure({ uiLocale: getLocale() });
      if (last) paint(controller.snapshot());
    },
  };
}
