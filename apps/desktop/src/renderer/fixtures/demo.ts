// Demo data for running the UI without Electron or a real claude (browser, screenshots, tests).
// Shape follows docs/roadmap/00-yagona-reja.md §6. Used only when `window.teamhouse` is absent.
import type { AgentSession, AgentStatus, GuestSession, PlanInfo } from '@teamhouse/shared';
import type { ChatMsg } from '../chat/chatModel';

const at = '2026-12-02T10:00:00.000Z';
const uuid = (n: number): string => `3f6c1a52-8d0e-4b7a-9c11-0a1b2c3d4e${String(n).padStart(2, '0')}`;
const mk = (n: number, name: string, role: string, spriteKey: string, status: AgentStatus, extra: Partial<AgentSession> = {}): AgentSession => ({
  id: uuid(n), name, role, projectPath: '/home/demo/teamhouse-project', spriteKey, status, isCoordinator: role === 'coordinator', startedAt: at, ...extra,
});

export const DEMO_AGENTS: AgentSession[] = [
  mk(51, 'Nur', 'coordinator', 'lead', 'thinking'),
  mk(52, 'Ali', 'frontend', 'worker-1', 'typing', { activity: { tool: 'Write', target: 'src/App.tsx' }, contextLeftPct: 72 }),
  mk(53, 'Vali', 'tests', 'worker-2', 'waiting_permission', { activity: { tool: 'Bash', target: 'pnpm test' }, contextLeftPct: 40 }),
  mk(54, 'Sara', 'backend', 'worker-3', 'reading', { provider: 'codex', activity: { tool: 'Read', target: 'server/db.ts' } }),
  mk(55, 'Dilya', 'reviewer', 'worker-4', 'idle', { provider: 'gemini' }),
  mk(56, 'Omon', 'docs', 'worker-5', 'running', { provider: 'agy', activity: { tool: 'Bash', target: 'pnpm build' } }),
];

/** Terminal sessions seen by the demo office (`?guests=none` hides them). Times are relative, so "N min ago" reads right. */
export const demoGuests = (now: number): GuestSession[] => [
  { id: '7c2e9b14-5a3d-4f60-8e21-9d0c4b7a1e90', name: 'site', projectPath: '/home/demo/site', lastActiveAt: new Date(now - 2 * 60_000).toISOString() },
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

export const DEMO_TERMINAL = (name: string): string =>
  `\x1b[2m${name} · demo terminal\x1b[0m\r\nThis is sample text. A real session shows claude here.\r\n\x1b[32m❯\x1b[0m `;

// ---- Demo for permissions, changes, system check (original sample text only) ----
export const DEMO_PERMISSIONS = [
  { requestId: 'p0000001', sessionId: uuid(53), tool: 'Bash', summary: 'Bash: rm -rf dist', answerable: true, requestedAt: '2026-12-03T09:00:01.000Z' },
  { requestId: 'p0000002', sessionId: uuid(52), tool: 'Write', summary: 'Write: src/components/Header.tsx', answerable: true, requestedAt: '2026-12-03T09:00:09.000Z' },
  { requestId: 'p0000003', sessionId: uuid(54), tool: 'Bash', summary: 'Bash: curl -s https://example.com/data.json', answerable: false, requestedAt: '2026-12-03T09:00:20.000Z' },
];

const P = '/home/demo/teamhouse-project';
export const DEMO_CHANGES = [
  { sessionId: uuid(52), path: `${P}/src/App.tsx`, kind: 'edit' as const, revertible: true, conflict: false,
    diff: ['--- a/src/App.tsx', '+++ b/src/App.tsx', '@@ -1,5 +1,6 @@', " import { Header } from './Header';", '-const title = "Demo";', '+const title = "TeamHouse demo";', '+const subtitle = "Sample";', ' export function App() {', '   return <Header title={title} />;', ' }'].join('\n') },
  { sessionId: uuid(52), path: `${P}/src/components/Header.tsx`, kind: 'create' as const, revertible: true, conflict: false,
    diff: ['--- /dev/null', '+++ b/src/components/Header.tsx', '@@ -0,0 +1,3 @@', '+export function Header({ title }: { title: string }) {', '+  return <h1>{title}</h1>;', '+}'].join('\n') },
  { sessionId: uuid(54), path: `${P}/server/db.ts`, kind: 'edit' as const, revertible: true, conflict: true,
    diff: ['--- a/server/db.ts', '+++ b/server/db.ts', '@@ -10,3 +10,3 @@', ' export const pool = {', '-  max: 5,', '+  max: 10,', ' };'].join('\n') },
  { sessionId: uuid(56), path: `${P}/assets/logo.png`, kind: 'create' as const, revertible: false, conflict: false, diff: '', note: 'Binary file: no copy was kept.' },
];

// ---- Demo for the chat pane and the plan card (sample text only, kept in memory by the demo bridge) ----
export const DEMO_MESSAGES: ChatMsg[] = [
  { id: 'demo-msg-1', from: uuid(51), to: 'all', text: 'Salom. Men Nur, koordinatorman. Vazifani yozing, reja tuzaman.', at: '2026-12-03T09:00:00.000Z' },
  { id: 'demo-msg-2', from: 'user', to: 'all', text: 'Landing sahifani tayyorlaylik.', at: '2026-12-03T09:01:00.000Z', kind: 'command' },
];

export const DEMO_PLAN: PlanInfo = {
  id: 'demo-plan-1', status: 'proposed', at: '2026-12-03T09:02:00.000Z',
  tasks: [
    { id: 'demo-task-1', key: 'layout', title: 'Sahifa tuzilmasi', brief: 'Bo‘limlar va navigatsiya.', acceptance: 'Kompyuterda va telefonda ochiladi.', dependsOn: [], status: 'proposed' },
    { id: 'demo-task-2', key: 'content', title: 'Matn', brief: 'Uch tilda sarlavha va tavsif.', acceptance: 'uz, en, ru uchalasi to‘liq.', dependsOn: ['layout'], status: 'proposed' },
  ],
};

export const DEMO_DOCTOR = [
  { id: 'claude_installed', ok: true, detail: 'claude 2.1 found at /usr/local/bin/claude' },
  { id: 'claude_logged_in', ok: true, detail: 'signed in' },
  { id: 'pnpm_installed', ok: true, detail: 'pnpm 12.25.1' },
  { id: 'hooks_work', ok: true, detail: 'hook round trip: 14 ms' },
  { id: 'node_pty', ok: true, detail: 'loaded' },
  { id: 'global_hooks', ok: false, detail: 'Your global settings define hooks for 12 event types. A blocking hook slows every action. TeamHouse does not change them.' },
] as const;
