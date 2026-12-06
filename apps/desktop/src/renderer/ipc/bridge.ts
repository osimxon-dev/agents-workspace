// One interface for the renderer: the real preload bridge, or a demo bridge that plays fixtures (demoBridge.ts).
import type { AgentsBridge } from '@agentlounge/shared';
import { createDemoBridge } from './demoBridge';

export interface Bridge extends AgentsBridge {
  /** True when no Electron preload is present and fixtures are played instead. */
  readonly demo: boolean;
}

export function getBridge(): Bridge {
  const real = typeof window !== 'undefined' ? window.agentlounge?.agents : undefined;
  if (real) return { demo: false, invoke: real.invoke.bind(real), onEvent: real.onEvent.bind(real) };
  return createDemoBridge();
}
