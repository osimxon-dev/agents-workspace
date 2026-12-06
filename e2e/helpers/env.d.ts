// The preload bridge, typed from the shared contract (type only: nothing from @agentlounge/shared runs in the tests).
import type { AgentsBridge } from '@agentlounge/shared';

declare global {
  interface Window {
    agentlounge?: { agents: AgentsBridge };
  }
}
export {};
