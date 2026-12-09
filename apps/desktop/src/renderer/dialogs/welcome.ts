// First-open screen (plan C3): is Claude Code installed, is it logged in, then pick a folder. Shown once: the flag is
// set when the person adds a worker from here or closes it (button, ×, Escape). Existing users (workers or folders
// already saved) never see it. Links are plain selectable text: a link would navigate the app window.
import type { AgentCommandOutput } from '@agentlounge/shared';
import type { Bridge } from '../ipc/bridge';
import { errorText } from '../ipc/errors';
import { t } from '../i18n';

type DoctorCheck = AgentCommandOutput<'doctor.run'>['checks'][number];
/** The same address the Check panel names. Copied, not opened: the app window does not navigate. */
export const INSTALL_URL = 'https://claude.com/claude-code';

export const WELCOME_FLAG = 'agentlounge.welcomed';
export type StepState = 'ok' | 'fail' | 'wait';
export interface WelcomeSteps {
  installed: StepState;
  loggedIn: StepState;
  ready: boolean;
  otherProblems: boolean;
}

/** Only the two checks a person can act on gate the steps. Other failures (pnpm, hooks, pty) get one line pointing at the Check panel. */
export function welcomeSteps(checks: readonly DoctorCheck[] | null): WelcomeSteps {
  if (!checks) return { installed: 'wait', loggedIn: 'wait', ready: false, otherProblems: false };
  const ok = (id: DoctorCheck['id']): boolean | undefined => checks.find((c) => c.id === id)?.ok;
  const installed: StepState = ok('claude_installed') ? 'ok' : 'fail';
  const loggedIn: StepState = installed !== 'ok' ? 'wait' : ok('claude_logged_in') ? 'ok' : 'fail';
  const otherProblems = checks.some((c) => !c.ok && (c.id === 'hooks_work' || c.id === 'node_pty'));
  return { installed, loggedIn, ready: installed === 'ok' && loggedIn === 'ok', otherProblems };
}

/** Show once, and never to someone who already has workers or folders saved. */
export function shouldShowWelcome(o: {
  flagSet: boolean;
  agents: number;
  /** Workers in the history: a person who had workers before counts as "has workers", even though the office starts empty. */
  history: number;
  projects: number;
  demo: boolean;
  forced: boolean;
}): boolean {
  if (o.demo) return o.forced;
  return !o.flagSet && o.agents === 0 && o.history === 0 && o.projects === 0;
}

export interface Welcome {
  open(): void;
  relabel(): void;
}

export function createWelcome(
  dlg: HTMLDialogElement,
  bridge: Bridge,
  onAddWorker: () => void,
  onOpenDoctor: () => void,
  setFlag: () => void,
): Welcome {
  const title = dlg.querySelector<HTMLElement>('[data-welcome-title]')!;
  const intro = dlg.querySelector<HTMLElement>('[data-welcome-intro]')!;
  const list = dlg.querySelector<HTMLOListElement>('[data-welcome-steps]')!;
  const other = dlg.querySelector<HTMLButtonElement>('[data-welcome-other]')!;
  const errEl = dlg.querySelector<HTMLElement>('[data-welcome-error]')!;
  const recheck = dlg.querySelector<HTMLButtonElement>('[data-welcome-recheck]')!;
  const later = dlg.querySelector<HTMLButtonElement>('[data-welcome-later]')!;
  const add = dlg.querySelector<HTMLButtonElement>('[data-welcome-add]')!;
  let checks: DoctorCheck[] | null = null;
  let busy = false;
  let error: Parameters<typeof errorText>[0] | null = null;
  let copied = false;

  const step = (state: StepState, name: string, help: string | null): HTMLLIElement => {
    const li = document.createElement('li');
    li.className = 'welcome-step';
    li.dataset['state'] = state;
    const head = document.createElement('div');
    head.className = 'welcome-step-head';
    const mark = document.createElement('span');
    mark.className = 'welcome-mark';
    mark.textContent = state === 'ok' ? '✓' : state === 'fail' ? '✗' : '·';
    mark.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span');
    label.textContent = name;
    const st = document.createElement('span');
    st.className = 'sr-only';
    st.textContent = t(`welcome.state.${state}`);
    head.append(mark, label, st);
    li.append(head);
    if (help) {
      const p = document.createElement('p');
      p.className = 'muted welcome-help';
      p.textContent = help;
      li.append(p);
    }
    if (state === 'fail' && name === t('welcome.install')) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'link-button welcome-help';
      b.textContent = copied ? t('welcome.copied') : t('welcome.copy');
      b.addEventListener('click', () => {
        void navigator.clipboard.writeText(INSTALL_URL).then(
          () => {
            copied = true;
            render();
          },
          () => {
            /* clipboard refused: the address stays in the text above */
          },
        );
      });
      li.append(b);
    }
    return li;
  };

  function render(): void {
    title.textContent = t('welcome.title');
    intro.textContent = t('welcome.intro');
    const s = welcomeSteps(checks);
    list.replaceChildren(
      step(s.installed, t('welcome.install'), s.installed === 'fail' ? t('welcome.installHelp') : null),
      step(s.loggedIn, t('welcome.login'), s.loggedIn === 'fail' ? t('welcome.loginHelp') : null),
      step(s.ready ? 'ok' : 'wait', t('welcome.folder'), s.ready ? t('welcome.folderHelp') : null),
    );
    other.hidden = !s.otherProblems;
    other.textContent = t('welcome.other');
    errEl.hidden = !error;
    errEl.textContent = error ? t('welcome.failed', { msg: errorText(error) }) : '';
    recheck.textContent = busy ? t('doctor.running') : t('welcome.recheck');
    recheck.disabled = busy;
    later.textContent = t('welcome.later');
    add.textContent = t('bar.add');
    add.disabled = !s.ready;
  }

  async function run(): Promise<void> {
    busy = true;
    error = null;
    render();
    const r = await bridge.invoke('doctor.run', {});
    busy = false;
    if (r.ok) checks = r.data.checks;
    else error = r.error;
    render();
  }

  // Any way of closing counts as "seen" (Escape included); adding a worker closes it first, so dialogs never stack.
  // The flag is written in the same tick as the closing (`cancel` is Escape): the `close` event arrives later, and a reload
  // or quit in between would bring the dialog back on top of the page.
  dlg.addEventListener('cancel', setFlag);
  dlg.addEventListener('close', setFlag);
  const closeSeen = (): void => {
    setFlag();
    dlg.close();
  };
  recheck.addEventListener('click', () => {
    void run();
  });
  later.addEventListener('click', closeSeen);
  other.addEventListener('click', () => {
    closeSeen();
    onOpenDoctor();
  });
  add.addEventListener('click', () => {
    closeSeen();
    onAddWorker();
  });

  return {
    open() {
      render();
      if (!dlg.open) dlg.showModal();
      void run();
    },
    relabel() {
      if (dlg.open) render();
    },
  };
}
