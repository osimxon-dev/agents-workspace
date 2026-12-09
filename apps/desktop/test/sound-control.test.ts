import { afterEach, describe, expect, it, vi } from 'vitest';
import { DICTS, setLocale } from '../src/renderer/i18n';
import { createSoundPlayer, type AudioContextLike } from '../src/renderer/app/sound';
import { createSoundControl, ICON_OFF, ICON_ON } from '../src/renderer/app/soundControl';

afterEach(() => setLocale('uz'));

/** A context that starts suspended (autoplay rules): tones may only be scheduled after resume() resolved. */
function suspendedContext() {
  const log: string[] = [];
  let resolveResume: () => void = () => undefined;
  const ctx: AudioContextLike = {
    currentTime: 1,
    state: 'suspended',
    destination: {},
    resume: () =>
      new Promise<void>((r) => {
        log.push('resume');
        resolveResume = () => {
          (ctx as { state: string }).state = 'running';
          r();
        };
      }),
    createOscillator: () => {
      log.push('osc');
      return { type: 'sine', frequency: { setValueAtTime() {} }, connect() {}, start() {}, stop() {} };
    },
    createGain: () => ({
      gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} },
      connect() {},
    }),
  };
  return { ctx, log, finish: () => resolveResume() };
}

describe('sound player: gesture-safe', () => {
  it('schedules tones only after resume() resolved on a suspended context', async () => {
    const { ctx, log, finish } = suspendedContext();
    const p = createSoundPlayer({ createContext: () => ctx });
    p.setEnabled(true);
    expect(p.play('permission')).toBe(true);
    expect(log).toEqual(['resume']); // nothing scheduled yet
    finish();
    await Promise.resolve();
    await Promise.resolve();
    expect(log.filter((x) => x === 'osc').length).toBe(2);
  });

  it('prime() creates and resumes the context without playing anything', () => {
    const { ctx, log } = suspendedContext();
    const create = vi.fn(() => ctx);
    const p = createSoundPlayer({ createContext: create });
    p.prime();
    expect(create).toHaveBeenCalledTimes(1);
    expect(log).toEqual(['resume']);
  });

  it('the test cue ignores the cooldown', () => {
    const { ctx } = suspendedContext();
    (ctx as { state: string }).state = 'running';
    const p = createSoundPlayer({ createContext: () => ctx, now: () => 5 });
    p.setEnabled(true);
    expect(p.play('test')).toBe(true);
    expect(p.play('test')).toBe(true);
  });
});

function parts(enabled = false) {
  const player = {
    on: enabled,
    setEnabled(v: boolean) {
      this.on = v;
    },
    isEnabled() {
      return this.on;
    },
    prime: vi.fn(),
    play: vi.fn(() => true),
  };
  const attrs: Record<string, string> = {};
  const chatBtn = { title: '', innerHTML: '', setAttribute: (k: string, v: string) => void (attrs[k] = v) };
  const menuBox = { checked: false };
  const persist = vi.fn();
  return { player, attrs, chatBtn, menuBox, persist };
}

describe('sound control: menu checkbox and chat button stay in sync', () => {
  it('turning on from either control primes, plays one test cue, saves, and updates both', () => {
    setLocale('en');
    const p = parts();
    const c = createSoundControl(p);
    c.setSounds(true, true);
    expect(p.player.isEnabled()).toBe(true);
    expect(p.player.prime).toHaveBeenCalledTimes(1);
    expect(p.player.play).toHaveBeenCalledTimes(1);
    expect(p.player.play).toHaveBeenCalledWith('test');
    expect(p.persist).toHaveBeenCalledWith(true);
    expect(p.menuBox.checked).toBe(true);
    expect(p.attrs['aria-pressed']).toBe('true');
    expect(p.chatBtn.innerHTML).toBe(ICON_ON);
    expect(p.chatBtn.title).toContain(DICTS.en['sound.on']!);
  });

  it('turning off: no cue, saved, checkbox and button show off', () => {
    const p = parts(true);
    const c = createSoundControl(p);
    c.setSounds(false, true);
    expect(p.player.play).not.toHaveBeenCalled();
    expect(p.persist).toHaveBeenCalledWith(false);
    expect(p.menuBox.checked).toBe(false);
    expect(p.attrs['aria-pressed']).toBe('false');
    expect(p.chatBtn.innerHTML).toBe(ICON_OFF);
  });

  it('applying the saved value at start paints both controls but neither saves nor plays', () => {
    const p = parts();
    createSoundControl(p).setSounds(true, false);
    expect(p.menuBox.checked).toBe(true);
    expect(p.attrs['aria-pressed']).toBe('true');
    expect(p.persist).not.toHaveBeenCalled();
    expect(p.player.play).not.toHaveBeenCalled();
  });

  it('relabel redraws in the new language', () => {
    const p = parts(true);
    const c = createSoundControl(p);
    setLocale('ru');
    c.relabel();
    expect(p.attrs['aria-label']).toBe(DICTS.ru['menu.sounds']);
    expect(p.chatBtn.title).toContain(DICTS.ru['sound.on']!);
  });
});
