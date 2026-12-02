// IPC for agents: every request is validated with the shared zod schema; every reply is {ok, data|error}.
import { agentCommands, AGENT_EVENT_CHANNEL, type AgentCommand, type AgentEvent } from '@olam/shared';
import { AgentError, type AgentManager } from './manager.js';

export interface IpcLike {
  handle(channel: string, listener: (event: { senderFrame?: { url: string } | null }, input: unknown) => unknown): void;
}
export interface Broadcaster { send(channel: string, event: AgentEvent): void }

type Result = { ok: true; data: unknown } | { ok: false; error: { code: string; message: string } };
const fail = (code: string, message: string): Result => ({ ok: false, error: { code, message } });

/** Our packaged page (file:) or, in dev, exactly the dev server origin. A prefix match would accept localhost:5173.evil.test. */
export const isOwnFrame = (url: string | undefined, devUrl: string | undefined): boolean => {
  if (!url) return false;
  try {
    const u = new URL(url);
    if (u.protocol === 'file:') return true;
    return !!devUrl && u.origin === new URL(devUrl).origin;
  } catch { return false; }
};

export function registerAgentIpc(ipc: IpcLike, manager: AgentManager, opts: { devUrl?: string } = {}): void {
  const run: { [C in AgentCommand]?: (input: never) => Promise<unknown> | unknown } = {
    'agent.spawn': (i: { projectPath: string }) => manager.spawn(i),
    'agent.kill': (i: { id: string }) => { manager.kill(i.id); return {}; },
    'terminal.input': (i: { id: string; data: string }) => { manager.input(i.id, i.data); return {}; },
    'terminal.resize': (i: { id: string; cols: number; rows: number }) => { manager.resize(i.id, i.cols, i.rows); return {}; },
    'terminal.replay': (i: { id: string }) => ({ data: manager.replay(i.id) }),
  };
  for (const name of Object.keys(agentCommands) as AgentCommand[]) {
    ipc.handle(`olam:${name}`, async (event, raw) => {
      if (!isOwnFrame(event.senderFrame?.url, opts.devUrl)) return fail('permission_denied', 'untrusted sender');
      const parsed = agentCommands[name].input.safeParse(raw);
      if (!parsed.success) return fail('validation', parsed.error.issues[0]?.message ?? 'invalid input');
      const impl = run[name];
      if (!impl) return fail('internal', `${name} is not implemented yet`);
      try {
        const data = await (impl as (i: unknown) => unknown)(parsed.data);
        return { ok: true, data } satisfies Result;
      } catch (e) {
        if (e instanceof AgentError) return fail(e.code, e.message);
        return fail('internal', e instanceof Error ? e.message : 'unknown error');
      }
    });
  }
}

export const broadcast = (target: Broadcaster) => (event: AgentEvent): void => target.send(AGENT_EVENT_CHANNEL, event);
