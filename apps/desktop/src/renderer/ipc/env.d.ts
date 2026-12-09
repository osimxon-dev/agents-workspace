import type { AgentsBridge } from '@teamhouse/shared';

declare global {
  interface Window {
    /** Exposed by the preload script. Absent when the page is opened outside Electron (demo mode). */
    teamhouse?: { agents: AgentsBridge };
  }
}
export {};
