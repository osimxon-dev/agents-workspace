// When to show the first-open screen (C3), and the flag that says it was seen.
import type { Bridge } from '../ipc/bridge';
import { shouldShowWelcome, WELCOME_FLAG, type Welcome } from '../dialogs/welcome';

export const setWelcomed = (): void => {
  try {
    localStorage.setItem(WELCOME_FLAG, '1');
  } catch {
    /* storage unavailable */
  }
};

/** First-open screen (C3): once, and never for someone who already has workers or folders. Demo: only with ?welcome. */
export async function maybeWelcome(bridge: Bridge, welcome: Welcome): Promise<void> {
  let flagSet = false;
  try {
    flagSet = localStorage.getItem(WELCOME_FLAG) === '1';
  } catch {
    /* storage unavailable */
  }
  const forced = new URLSearchParams(location.search).has('welcome');
  if (!bridge.demo && flagSet) return;
  let agents = 0,
    projects = 0;
  if (!bridge.demo) {
    const [a, p] = await Promise.all([bridge.invoke('agents.list', {}), bridge.invoke('projects.list', {})]);
    agents = a.ok ? a.data.length : 0;
    projects = p.ok ? p.data.length : 0;
  }
  if (shouldShowWelcome({ flagSet, agents, projects, demo: bridge.demo, forced })) welcome.open();
  else if (!bridge.demo) setWelcomed(); // an existing user: never show it later either
}
