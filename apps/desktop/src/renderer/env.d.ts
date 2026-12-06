import type { AgentsBridge } from '@agentlounge/shared';

declare global {
  interface Window {
    /** Exposed by the preload script. Absent when the page is opened outside Electron (demo mode). */
    agentlounge?: { agents: AgentsBridge };
  }
}
export {};
