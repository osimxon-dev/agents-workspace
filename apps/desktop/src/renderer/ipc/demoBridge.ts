// Demo bridge: plays the fixtures when the page runs without Electron (browser, screenshots, tests).
import type { AgentCommand, AgentCommandInput, AgentCommandOutput, AgentEvent, AgentResult, AgentSession, HistoryEntry, LimitWindow, PlanInfo } from '@teamhouse/shared';
import { demoGuests, DEMO_AGENTS, DEMO_CHANGES, DEMO_DOCTOR, DEMO_MESSAGES, DEMO_PERMISSIONS, DEMO_PLAN, DEMO_SCRIPT, DEMO_TASKS, DEMO_TERMINAL } from '../fixtures/demo';
import type { ChatMsg } from '../chat/chatModel';
import type { Bridge } from './bridge';
import { demoSubagents } from '../agents/subagents';
import { demoVoice } from './demoVoice';

export function createDemoBridge(): Bridge {
  const listeners = new Set<(e: AgentEvent) => void>();
  let seq = 1;
  const params = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
  const empty = params.has('empty'); // ?empty: no workers, chat, plan or history
  let agents = (empty ? [] : DEMO_AGENTS).map((a) => ({ ...a }));
  const emit = (e: AgentEvent): void => { for (const l of listeners) l(e); };
  const ts = (): string => new Date().toISOString();
  const typed = new Map<string, string>();
  let perms = DEMO_PERMISSIONS.map((p) => ({ ...p }));
  let changes = DEMO_CHANGES.map((c) => ({ ...c }));
  if (params.get('idle') === 'all') // ?idle=all: every demo worker rests (break-room screenshots)
    agents = agents.map((a) => ({ ...a, status: 'idle' as const, activity: undefined }));
  const noGit = params.has('nogit');
  let messages: ChatMsg[] = (empty ? [] : DEMO_MESSAGES).map((m) => ({ ...m }));
  let plan: PlanInfo | undefined = empty ? undefined : { ...DEMO_PLAN, tasks: DEMO_PLAN.tasks.map((t) => ({ ...t })) };
  let msgSeq = 2;
  // Workers of an "earlier run" (history panel screenshots and tests).
  let history: HistoryEntry[] = empty ? [] : [
    { id: '3f6c1a52-8d0e-4b7a-9c11-0a1b2c3d4e90', name: 'Nodira', role: 'backend', projectPath: '/home/demo/site', spriteKey: 'worker-4', isCoordinator: false, startedAt: '2026-12-08T09:00:00.000Z', endedAt: '2026-12-08T11:20:00.000Z' },
    { id: '3f6c1a52-8d0e-4b7a-9c11-0a1b2c3d4e91', name: 'Timur', role: 'tester', projectPath: '/home/demo/teamhouse-project', spriteKey: 'worker-5', isCoordinator: false, startedAt: '2026-12-07T14:00:00.000Z' },
  ];

  let step = 0;
  const tick = (): void => {
    const s = DEMO_SCRIPT[step % DEMO_SCRIPT.length]!;
    step++;
    if (agents.some((a) => a.id === s.id)) {
      agents = agents.map((a) => (a.id === s.id ? { ...a, ...s.patch } : a));
      emit({ v: 1, seq: ++seq, ts: ts(), type: 'agent.updated', payload: { id: s.id, patch: s.patch } } as AgentEvent);
    }
    timer = setTimeout(tick, DEMO_SCRIPT[step % DEMO_SCRIPT.length]!.after);
  };
  let timer: ReturnType<typeof setTimeout> | undefined;
  const reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Autoplay starts when the first listener appears; paused with ?still for screenshots.
  const still = typeof location !== 'undefined' && new URLSearchParams(location.search).has('still');
  const start = (): void => { if (!timer && !still && !reducedMotion) timer = setTimeout(tick, 1500); };

  const ok = <T>(data: T): AgentResult<T> => ({ ok: true, data });
  async function invoke<C extends AgentCommand>(command: C, input: AgentCommandInput<C>): Promise<AgentResult<AgentCommandOutput<C>>> {
    const out = (v: unknown): AgentResult<AgentCommandOutput<C>> => ok(v) as AgentResult<AgentCommandOutput<C>>;
    switch (command) {
      case 'agent.spawn': {
        const i = input as AgentCommandInput<'agent.spawn'>;
        const n = agents.length + 60;
        const a: AgentSession = {
          id: `3f6c1a52-8d0e-4b7a-9c11-0a1b2c3d4e${String(n).padStart(2, '0')}`, name: i.name ?? `Agent ${agents.length + 1}`, role: i.role ?? 'frontend',
          projectPath: i.projectPath, spriteKey: i.spriteKey ?? 'worker-2', status: 'starting', isCoordinator: false, startedAt: ts(),
        };
        agents = [...agents, a];
        emit({ v: 1, seq: ++seq, ts: ts(), type: 'agent.added', payload: a });
        setTimeout(() => {
          agents = agents.map((x) => (x.id === a.id ? { ...x, status: 'idle' as const } : x));
          emit({ v: 1, seq: ++seq, ts: ts(), type: 'agent.updated', payload: { id: a.id, patch: { status: 'idle' } } });
        }, 1200);
        return out(a);
      }
      case 'agent.kill': {
        const id = (input as AgentCommandInput<'agent.kill'>).id;
        agents = agents.filter((a) => a.id !== id);
        emit({ v: 1, seq: ++seq, ts: ts(), type: 'agent.removed', payload: { id, reason: 'killed' } });
        return out({});
      }
      case 'history.list': return out(history.map((h) => ({ ...h })));
      case 'history.remove': {
        const id = (input as AgentCommandInput<'history.remove'>).sessionId;
        if (!history.some((h) => h.id === id)) return { ok: false, error: { code: 'not_found', message: 'not in the history', reason: 'agent_gone' } };
        history = history.filter((h) => h.id !== id);
        return out({});
      }
      case 'agent.resume': {
        const id = (input as AgentCommandInput<'agent.resume'>).sessionId;
        const h = history.find((x) => x.id === id);
        if (!h) return { ok: false, error: { code: 'not_found', message: 'no saved worker', reason: 'agent_gone' } };
        history = history.filter((x) => x !== h);
        const a: AgentSession = { id: h.id, name: h.name, role: h.role, projectPath: h.projectPath, spriteKey: h.spriteKey, isCoordinator: h.isCoordinator, startedAt: h.startedAt, status: 'starting' };
        agents = [...agents, a];
        emit({ v: 1, seq: ++seq, ts: ts(), type: 'agent.added', payload: a });
        return out(a);
      }
      case 'terminal.replay': {
        const id = (input as AgentCommandInput<'terminal.replay'>).id;
        return out({ data: DEMO_TERMINAL(agents.find((a) => a.id === id)?.name ?? '?') });
      }
      case 'terminal.input': {
        const i = input as AgentCommandInput<'terminal.input'>;
        const data = i.data === '\r' ? '\r\n' : i.data;
        typed.set(i.id, (typed.get(i.id) ?? '') + i.data);
        emit({ v: 1, seq: ++seq, ts: ts(), type: 'terminal.data', payload: { id: i.id, data } });
        return out({});
      }
      case 'terminal.resize': return out({});
      case 'permission.answer': {
        const i = input as AgentCommandInput<'permission.answer'>;
        const p = perms.find((x) => x.requestId === i.requestId);
        if (!p) return { ok: false, error: { code: 'not_found', message: 'request already closed' } };
        perms = perms.filter((x) => x !== p);
        emit({ v: 1, seq: ++seq, ts: ts(), type: 'permission.resolved', payload: { requestId: p.requestId, allowed: i.allow, by: 'user' } });
        return out({});
      }
      case 'change.list': {
        const sid = (input as AgentCommandInput<'change.list'>).sessionId;
        const list = changes.filter((c) => !sid || c.sessionId === sid).map((c) => ({ ...c, revertible: c.revertible && !noGit }));
        return out({ git: !noGit, ...(noGit ? { warning: 'Not a git repository: changes are listed but cannot be reverted.' } : {}), changes: list });
      }
      case 'change.revert': {
        const i = input as AgentCommandInput<'change.revert'>;
        const hit = changes.filter((c) => c.sessionId === i.sessionId && (!i.paths || i.paths.includes(c.path)));
        const conflicts = i.force ? [] : hit.filter((c) => c.conflict).map((c) => c.path);
        changes = changes.filter((c) => !hit.includes(c) || conflicts.includes(c.path));
        return out({ conflicts });
      }
      case 'chat.history': {
        const limit = (input as AgentCommandInput<'chat.history'>).limit ?? 200;
        return out(messages.slice(-limit));
      }
      case 'chat.send': {
        const i = input as AgentCommandInput<'chat.send'>;
        const isCommand = i.mode === 'command';
        if (isCommand && plan && (plan.status === 'proposed' || plan.status === 'approved')) {
          return { ok: false, error: { code: 'conflict', message: 'a plan is already active' } };
        }
        msgSeq++;
        const m: ChatMsg = { id: `demo-msg-${msgSeq}`, from: 'user', to: 'all', text: i.text, at: ts(), ...(isCommand ? { kind: 'command' as const } : {}) };
        messages = [...messages, m];
        emit({ v: 1, seq: ++seq, ts: ts(), type: 'chat.message', payload: m } as AgentEvent);
        if (isCommand) {
          plan = { id: `demo-plan-${msgSeq}`, status: 'proposed', at: ts(), tasks: DEMO_PLAN.tasks.map((t) => ({ ...t, id: `${t.id}-${msgSeq}` })) };
          emit({ v: 1, seq: ++seq, ts: ts(), type: 'plan.updated', payload: plan } as AgentEvent);
        }
        return out(m);
      }
      case 'plan.approve': {
        const i = input as AgentCommandInput<'plan.approve'>;
        if (!plan || plan.id !== i.planId) return { ok: false, error: { code: 'not_found', message: 'no such plan' } };
        if (plan.status !== 'proposed') return { ok: false, error: { code: 'conflict', message: `the plan is ${plan.status}` } };
        plan = { ...plan, status: 'approved' };
        emit({ v: 1, seq: ++seq, ts: ts(), type: 'plan.updated', payload: plan } as AgentEvent);
        return out({});
      }
      case 'doctor.run': {
        // ?doctor=noclaude|nologin|nopty plays a failing first-open check (screenshots of the welcome screen).
        const fail = { noclaude: ['claude_installed', 'claude_logged_in'], nologin: ['claude_logged_in'], nopty: ['node_pty'] }[params.get('doctor') ?? ''] ?? [];
        return out({ checks: DEMO_DOCTOR.map((c) => (fail.includes(c.id) ? { ...c, ok: false, detail: 'demo: failed' } : { ...c })) });
      }
      case 'projects.list': return out([{ path: '/home/demo/teamhouse-project', name: 'teamhouse-project' }, { path: '/home/demo/site', name: 'site' }]);
      case 'projects.add': return out({});
      // ?pick=cancel plays a cancelled folder dialog (the field must not change).
      case 'projects.pick': return out(params.get('pick') === 'cancel' ? null : '/home/demo/agentlounge-project');
      case 'projects.pick': return out(params.get('pick') === 'cancel' ? null : '/home/demo/teamhouse-project');
      case 'logs.open': return out({});
      case 'settings.get': return out({ locale: 'uz' as const, skipPermissions: false, permissionMode: 'default' as const, notifications: true, sounds: false });
      case 'settings.set': case 'logs.open': return out({});
      default:
        return (demoVoice(command, params) as AgentResult<AgentCommandOutput<C>> | undefined) ?? { ok: false, error: { code: 'internal', message: `${command} is not available in demo mode` } };
    }
  }
  return {
    demo: true,
    invoke,
    onEvent(l) {
      listeners.add(l);
      queueMicrotask(() => {
        l({ v: 1, seq: ++seq, ts: ts(), type: 'agents.snapshot', payload: { agents } });
        if (!empty && params.get('subagents') !== 'none') for (const list of demoSubagents({ many: agents[1]!.id, one: agents[3]!.id, two: agents[0]!.id })) l({ v: 1, seq: ++seq, ts: ts(), type: 'subagents.updated', payload: { parentId: list[0]!.parentId, subagents: list } });
        if (!empty && params.get('guests') !== 'none') l({ v: 1, seq: ++seq, ts: ts(), type: 'guests.updated', payload: { guests: demoGuests(Date.now()) } });
        if (plan) l({ v: 1, seq: ++seq, ts: ts(), type: 'plan.updated', payload: plan } as AgentEvent);
        for (const t of empty ? [] : DEMO_TASKS) l({ v: 1, seq: ++seq, ts: ts(), type: 'task.updated', payload: { ...t } });
        if (!empty && params.get('perms') !== 'none') for (const p of perms) l({ v: 1, seq: ++seq, ts: ts(), type: 'permission.requested', payload: { ...p } });
        const lim = params.get('limit');
        if (lim !== null) l({ v: 1, seq: ++seq, ts: ts(), type: 'usage.updated', payload: { inputTokens: 184_000, outputTokens: 22_000, ...demoLimits(lim) } });
        else if (!params.has('nolimit')) l({ v: 1, seq: ++seq, ts: ts(), type: 'usage.updated', payload: { inputTokens: 184_000, outputTokens: 22_000, limitLeftPct: 62, limits: { fiveHour: { leftPct: 77, resetsAt: new Date(Date.now() + 2 * 3600_000).toISOString() }, weekly: { leftPct: 62, resetsAt: new Date(Date.now() + 4 * 86_400_000).toISOString() } } } });
        else l({ v: 1, seq: ++seq, ts: ts(), type: 'usage.updated', payload: { inputTokens: 184_000, outputTokens: 22_000 } });
      });
      start();
      return () => { listeners.delete(l); };
    },
  };
}

/**
 * `?limit=<5h>,<week>` for screenshots of each limit state, e.g. `?limit=20,8`. A window given as `-` is one Claude did
 * not report. Reset times are demo values: in 2 hours and in 4 days.
 */
export function demoLimits(spec: string): { limitLeftPct?: number; limits?: { fiveHour?: LimitWindow; weekly?: LimitWindow } } {
  const [a, b] = spec.split(',').map((x) => (x === undefined || x.trim() === '-' || x.trim() === '' ? undefined : Number(x)));
  const ok = (n: number | undefined): n is number => n !== undefined && Number.isFinite(n) && n >= 0 && n <= 100;
  const limits: { fiveHour?: LimitWindow; weekly?: LimitWindow } = {};
  if (ok(a)) limits.fiveHour = { leftPct: a, resetsAt: new Date(Date.now() + 2 * 3600_000).toISOString() };
  if (ok(b)) limits.weekly = { leftPct: b, resetsAt: new Date(Date.now() + 4 * 86_400_000).toISOString() };
  const known = [limits.fiveHour?.leftPct, limits.weekly?.leftPct].filter(ok);
  return known.length ? { limitLeftPct: Math.min(...known), limits } : {};
}
