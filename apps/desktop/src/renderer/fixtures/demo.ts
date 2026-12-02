// Demo data for running the UI without Electron or a real claude (browser, screenshots, tests).
// Shape follows docs/roadmap/00-yagona-reja.md §6. Used only when `window.olam` is absent.
import type { AgentEvent, AgentSession, AgentStatus } from '@olam/shared';

const at = '2026-12-02T10:00:00.000Z';
const uuid = (n: number): string => `3f6c1a52-8d0e-4b7a-9c11-0a1b2c3d4e${String(n).padStart(2, '0')}`;
const mk = (n: number, name: string, role: string, spriteKey: string, status: AgentStatus, extra: Partial<AgentSession> = {}): AgentSession => ({
  id: uuid(n), name, role, projectPath: '/home/demo/olam-project', spriteKey, status, isCoordinator: role === 'coordinator', startedAt: at, ...extra,
});

export const DEMO_AGENTS: AgentSession[] = [
  mk(51, 'Nur', 'coordinator', 'lead', 'thinking'),
  mk(52, 'Ali', 'frontend', 'worker-1', 'typing', { activity: { tool: 'Write', target: 'src/App.tsx' }, contextLeftPct: 72 }),
  mk(53, 'Vali', 'tests', 'worker-2', 'waiting_permission', { activity: { tool: 'Bash', target: 'pnpm test' }, contextLeftPct: 40 }),
  mk(54, 'Sara', 'backend', 'worker-3', 'reading', { activity: { tool: 'Read', target: 'server/db.ts' } }),
  mk(55, 'Dilya', 'reviewer', 'worker-4', 'idle'),
  mk(56, 'Omon', 'docs', 'worker-5', 'running', { activity: { tool: 'Bash', target: 'pnpm build' } }),
];

type Step = { after: number; id: string; patch: Partial<AgentSession> };
/** Looping script of status changes. Each step is one event, like a hook would produce. */
export const DEMO_SCRIPT: Step[] = [
  { after: 1800, id: uuid(52), patch: { status: 'running', activity: { tool: 'Bash', target: 'pnpm typecheck' } } },
  { after: 1800, id: uuid(55), patch: { status: 'reading', activity: { tool: 'Read', target: 'README.md' } } },
  { after: 1800, id: uuid(51), patch: { status: 'waiting_input', activity: undefined } },
  { after: 1800, id: uuid(54), patch: { status: 'typing', activity: { tool: 'Edit', target: 'server/db.ts' } } },
  { after: 1800, id: uuid(56), patch: { status: 'error', activity: undefined } },
  { after: 1800, id: uuid(53), patch: { status: 'thinking', activity: undefined } },
  { after: 1800, id: uuid(52), patch: { status: 'idle', activity: undefined } },
  { after: 1800, id: uuid(56), patch: { status: 'typing', activity: { tool: 'Write', target: 'docs/guide.md' } } },
  { after: 1800, id: uuid(51), patch: { status: 'thinking' } },
  { after: 1800, id: uuid(53), patch: { status: 'waiting_permission', activity: { tool: 'Bash', target: 'rm -rf dist' } } },
];

export const DEMO_TASKS = [
  { id: 't1', title: 'Landing sahifa', status: 'running' }, { id: 't2', title: 'API sxemasi', status: 'done' }, { id: 't3', title: 'Testlar', status: 'claimed' },
  { id: 't4', title: 'Hujjat', status: 'proposed' }, { id: 't5', title: 'Xatolarni tuzatish', status: 'failed' }, { id: 't6', title: 'Tekshiruv', status: 'review' },
  { id: 't7', title: 'Deploy', status: 'blocked' }, { id: 't8', title: 'Logo', status: 'done' },
] as const;

export function demoSnapshot(seq = 1): AgentEvent {
  return { v: 1, seq, ts: at, type: 'agents.snapshot', payload: { agents: DEMO_AGENTS } };
}

export const DEMO_TERMINAL = (name: string): string =>
  `\x1b[2m${name} · demo terminal\x1b[0m\r\nThis is sample text. A real session shows claude here.\r\n\x1b[32m❯\x1b[0m `;
