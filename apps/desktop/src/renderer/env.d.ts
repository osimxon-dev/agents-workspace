import type { AgentsBridge } from '@olam/shared';

declare global {
  interface Window {
    /** Exposed by the preload script. Absent when the page is opened outside Electron (demo mode). */
    olam?: { agents: AgentsBridge };
  }
}
export {};
