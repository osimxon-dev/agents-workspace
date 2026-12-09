// First-open screen (plan C3) and the About/privacy panel (C4): the pure step and show logic, and texts in uz/en/ru.
import { describe, expect, it } from 'vitest';
import { getLocale, setLocale, t } from '../src/renderer/i18n';
import { shouldShowWelcome, welcomeSteps } from '../src/renderer/dialogs/welcome';

type Id = 'claude_installed' | 'claude_logged_in' | 'pnpm_installed' | 'hooks_work' | 'node_pty' | 'global_hooks';
const checks = (fail: Id[]) =>
  (['claude_installed', 'claude_logged_in', 'pnpm_installed', 'hooks_work', 'node_pty', 'global_hooks'] as Id[]).map(
    (id) => ({ id, ok: !fail.includes(id), detail: '' }),
  );

describe('welcome steps', () => {
  it('before the check runs, everything waits and adding is off', () => {
    expect(welcomeSteps(null)).toEqual({ installed: 'wait', loggedIn: 'wait', ready: false, otherProblems: false });
  });
  it('Claude missing: step 1 fails, step 2 waits (it cannot be logged in)', () => {
    expect(welcomeSteps(checks(['claude_installed', 'claude_logged_in']))).toMatchObject({
      installed: 'fail',
      loggedIn: 'wait',
      ready: false,
    });
  });
  it('installed but not signed in: step 2 fails', () => {
    expect(welcomeSteps(checks(['claude_logged_in']))).toMatchObject({
      installed: 'ok',
      loggedIn: 'fail',
      ready: false,
    });
  });
  it('both ok: ready; global hooks and pnpm do not block or warn here', () => {
    expect(welcomeSteps(checks(['global_hooks', 'pnpm_installed']))).toEqual({
      installed: 'ok',
      loggedIn: 'ok',
      ready: true,
      otherProblems: false,
    });
  });
  it('hooks or pty broken: still ready, but points at the Check panel', () => {
    expect(welcomeSteps(checks(['node_pty']))).toMatchObject({ ready: true, otherProblems: true });
    expect(welcomeSteps(checks(['hooks_work']))).toMatchObject({ otherProblems: true });
  });
});

describe('when the welcome shows', () => {
  const base = { flagSet: false, agents: 0, history: 0, projects: 0, demo: false, forced: false };
  it('a new user sees it once', () => {
    expect(shouldShowWelcome(base)).toBe(true);
    expect(shouldShowWelcome({ ...base, flagSet: true })).toBe(false);
  });
  it('an existing user (workers or folders saved) never sees it', () => {
    expect(shouldShowWelcome({ ...base, agents: 1 })).toBe(false);
    expect(shouldShowWelcome({ ...base, projects: 2 })).toBe(false);
  });
  it('workers that moved to the history count as "has workers": history alone hides it', () => {
    expect(shouldShowWelcome({ ...base, history: 3 })).toBe(false);
  });
  it('demo only with ?welcome', () => {
    expect(shouldShowWelcome({ ...base, demo: true })).toBe(false);
    expect(shouldShowWelcome({ ...base, demo: true, forced: true, flagSet: true })).toBe(true);
  });
});

describe('texts', () => {
  const keys = [
    'welcome.title',
    'welcome.intro',
    'welcome.install',
    'welcome.installHelp',
    'welcome.login',
    'welcome.loginHelp',
    'welcome.folder',
    'welcome.folderHelp',
    'welcome.other',
    'welcome.recheck',
    'welcome.later',
    'welcome.copy',
    'welcome.copied',
    'welcome.state.ok',
    'welcome.state.fail',
    'welcome.state.wait',
    'menu.about',
    'about.title',
    'about.privacy',
    'about.local',
    'about.claude',
    'about.creds',
    'about.data',
    'tab.terminal',
  ];
  it('exist in uz, en and ru; the install help names the address, privacy names Anthropic', () => {
    const before = getLocale();
    try {
      for (const l of ['uz', 'en', 'ru'] as const) {
        setLocale(l);
        for (const k of keys) expect(t(k), `${l} ${k}`).not.toBe(k);
        expect(t('welcome.installHelp')).toContain('claude.com/claude-code');
        expect(t('about.claude')).toContain('Anthropic');
      }
    } finally {
      setLocale(before);
    }
  });
  it('the collapse toggle strings are gone (the terminal is a full tab now)', () => {
    expect(t('term.collapse')).toBe('term.collapse');
  });
});
