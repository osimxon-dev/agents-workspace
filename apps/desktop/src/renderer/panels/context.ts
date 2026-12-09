// What every panel view gets from the dialog shell (panels.ts).
import type { Bridge } from '../ipc/bridge';
import type { AgentStore } from '../state/store';

export type PanelKind = 'permissions' | 'changes' | 'timeline' | 'doctor' | 'about' | 'guest' | 'history';

export interface PanelContext {
  title: HTMLElement;
  body: HTMLElement;
  bridge: Bridge;
  store: AgentStore;
  nameOf: (id: string) => string;
  /** The view shown now; null while the dialog is closed. */
  kind(): PanelKind | null;
  /** Draws the open view again (and the close button's label). */
  render(): void;
}
