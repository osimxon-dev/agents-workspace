// The preload bridge, typed from the shared contract (type only: nothing from @teamhouse/shared runs in the tests).
import type { AgentsBridge } from '@teamhouse/shared';

declare global {
  interface Window {
    teamhouse?: { agents: AgentsBridge };
  }
}
export {};
