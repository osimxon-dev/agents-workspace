// The renderer gets nothing from Node: only this typed bridge. Commands are whitelisted from the shared contract.
import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import { agentCommands, AGENT_EVENT_CHANNEL, type AgentEvent, type AgentsBridge } from '@agentlounge/shared';

const known = new Set<string>(Object.keys(agentCommands));

const agents: AgentsBridge = {
  invoke: ((command: string, input: unknown) => {
    if (!known.has(command))
      return Promise.resolve({ ok: false, error: { code: 'validation', message: `unknown command ${command}` } });
    return ipcRenderer.invoke(`agentlounge:${command}`, input);
  }) as AgentsBridge['invoke'],
  onEvent: (listener) => {
    const wrapped = (_e: IpcRendererEvent, event: AgentEvent): void => listener(event);
    ipcRenderer.on(AGENT_EVENT_CHANNEL, wrapped);
    return () => {
      ipcRenderer.removeListener(AGENT_EVENT_CHANNEL, wrapped);
    };
  },
};

contextBridge.exposeInMainWorld('agentlounge', { agents });
