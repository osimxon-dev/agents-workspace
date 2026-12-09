// Every text the push-to-talk button can show exists in uz, en and ru, and every reason main can send has a sentence.
import { agentErrorReason } from '@agentlounge/shared';
import { describe, expect, it } from 'vitest';
import { DICTS, LOCALES } from '../src/renderer/i18n';
import { REASONS } from '../src/renderer/chat/voiceTypes';

const STATES = ['unavailable', 'no-model', 'downloading', 'ready', 'starting', 'listening', 'transcribing', 'error'];
const HINTS = ['too-short', 'no-speech', 'limit', 'warn-limit', 'inserted', 'partial'];
const ERRORS = [
  'mic-denied',
  'mic-not-found',
  'mic-busy',
  'mic-failed',
  'engine-crash',
  'engine-missing',
  'model-missing',
  'model-corrupt',
  'download-failed',
  'no-space',
  'busy',
];
const NOTES = ['listening', 'transcribing', 'downloading', 'no-model', 'unavailable'];
const DIALOG = ['title', 'body', 'beta', 'download', 'cancel'];
const LIVE = ['listening', 'inserted', 'cancelled'];

describe('voice texts', () => {
  const keys = [
    'voice.lang.label',
    'voice.beta',
    'voice.cancel',
    'menu.voiceAutosend',
    ...STATES.map((s) => `voice.mic.${s}`),
    ...HINTS.map((h) => `voice.hint.${h}`),
    ...ERRORS.map((e) => `voice.err.${e}`),
    ...NOTES.map((n) => `voice.note.${n}`),
    ...DIALOG.map((d) => `voice.dialog.${d}`),
    ...LIVE.map((l) => `voice.live.${l}`),
  ];

  it.each(LOCALES)('%s has every key the button uses', (l) => {
    for (const k of keys) expect(DICTS[l][k]?.trim(), `${l}:${k}`).toBeTruthy();
  });

  it('the download dialog and the progress note keep their placeholders in every language', () => {
    for (const l of LOCALES) {
      for (const v of ['{lang}', '{zip}', '{disk}']) expect(DICTS[l]['voice.dialog.body'], `${l} ${v}`).toContain(v);
      expect(DICTS[l]['voice.note.downloading'], l).toContain('{pct}');
      expect(DICTS[l]['voice.hint.warn-limit'], l).toContain('{s}');
    }
  });

  it('the Russian "beta" badge is mentioned in the download dialog text', () => {
    for (const l of LOCALES) expect(DICTS[l]['voice.dialog.beta']?.toLowerCase(), l).toMatch(/beta|бета/);
  });

  it('every reason code main can send is mapped on the page and has a sentence everywhere', () => {
    const voiceReasons = agentErrorReason.options.filter((r) => r.startsWith('voice_'));
    for (const l of LOCALES)
      for (const r of voiceReasons) expect(DICTS[l][`err.${r}`]?.trim(), `${l}:${r}`).toBeTruthy();
    for (const r of Object.keys(REASONS)) expect(voiceReasons, r).toContain(r);
    for (const key of Object.values(REASONS)) expect(ERRORS, key).toContain(key);
  });
});
