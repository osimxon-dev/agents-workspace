// Mounts the shared office on one canvas that always fills its container.
import {
  OfficeRenderer,
  Scene,
  hitTest,
  layoutFor,
  type AssetPack,
  type BoardTask,
  type Layout,
} from '@agentlounge/world';
import type { AgentSession, GuestSession } from '@agentlounge/shared';
import { loadAssets } from './assets';

/** Diagnostics for `?perf` (frame times, status-change latency). Off unless the URL asks for it. */
export interface PerfLog {
  frames: number[];
  latency: { id: string; status: string; ms: number; seated: boolean }[];
  assets: string;
}
declare global {
  interface Window {
    __agentloungePerf?: PerfLog;
  }
}

/** A guest as the scene sees it: seated and resting. No hook reaches AgentLounge from a terminal session, so no status is invented. */
export function guestAsSeat(g: GuestSession): AgentSession {
  return {
    id: g.id,
    name: g.name,
    role: 'guest',
    projectPath: g.projectPath,
    spriteKey: 'guest',
    status: 'idle',
    isCoordinator: false,
    startedAt: g.lastActiveAt,
  };
}

export interface OfficeView {
  /** Workers, then guests (terminal sessions), which take the free desks and are drawn see-through. */
  setAgents(agents: readonly AgentSession[], guests?: readonly GuestSession[]): void;
  /** The word drawn under a guest's name, in the user's language. */
  setGuestLabel(label: string): void;
  setSelected(id: string | null): void;
  setTasks(tasks: readonly BoardTask[]): void;
  destroy(): void;
}

export function mountOffice(canvas: HTMLCanvasElement, onSelect: (id: string | null) => void): OfficeView {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas 2d is not available');
  const scene = new Scene();
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const font = getComputedStyle(document.documentElement).getPropertyValue('--font-mono').trim() || 'monospace';
  let selected: string | null = null;
  let tasks: readonly BoardTask[] = [];
  let guestIds: ReadonlySet<string> = new Set();
  let guestLabel = '';
  const renderer = new OfficeRenderer();
  let layout: Layout = layoutFor(scene, 1, 1);
  let raf = 0;
  let first = true;
  let assets: AssetPack | null = null;
  const perf = location.search.includes('perf');
  const log: PerfLog = { frames: [], latency: [], assets: 'pending' };
  if (perf) window.__agentloungePerf = log;
  // status changes waiting for the first frame that draws them
  const pending = new Map<string, { status: string; t: number; seatedAtChange: boolean }>();
  const lastStatus = new Map<string, string>();
  let prevNow = 0;
  void loadAssets().then((p) => {
    assets = p;
    log.assets = p ? `${p.loaded}/${p.total}` : 'fallback';
  });
  let width = 0,
    height = 0,
    dpr = 1;

  const resize = (): void => {
    const r = canvas.getBoundingClientRect();
    dpr = window.devicePixelRatio || 1;
    width = Math.max(1, Math.floor(r.width));
    height = Math.max(1, Math.floor(r.height));
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
  };

  const frame = (now: number): void => {
    scene.prune(now);
    layout = layoutFor(scene, width, height, dpr);
    renderer.render(ctx, scene, layout, now, {
      reducedMotion: motion.matches,
      selectedId: selected,
      font,
      tasks,
      assets,
      guests: guestIds,
      guestLabel,
    });
    if (perf) {
      if (prevNow) log.frames.push(now - prevNow);
      if (log.frames.length > 6000) log.frames.shift();
      prevNow = now;
      for (const [id, p] of pending) {
        const e = scene.get(id);
        if (e && e.agent.status === p.status && scene.progress(e, now) >= 1) {
          log.latency.push({ id, status: p.status, ms: performance.now() - p.t, seated: p.seatedAtChange });
          pending.delete(id);
        }
      }
    }
    raf = requestAnimationFrame(frame);
  };

  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();
  raf = requestAnimationFrame(frame);

  const pick = (e: MouseEvent): void => {
    const r = canvas.getBoundingClientRect();
    onSelect(hitTest(scene, layout, e.clientX - r.left, e.clientY - r.top));
  };
  canvas.addEventListener('click', pick);

  return {
    setAgents: (workers, guests = []) => {
      guestIds = new Set(guests.map((g) => g.id));
      const agents = [...workers, ...guests.filter((g) => !workers.some((w) => w.id === g.id)).map(guestAsSeat)];
      const t = performance.now();
      for (const a of agents) {
        const before = lastStatus.get(a.id);
        if (before !== undefined && before !== a.status) {
          const e = scene.get(a.id);
          pending.set(a.id, { status: a.status, t, seatedAtChange: !!e && scene.progress(e, t) >= 1 });
        }
        lastStatus.set(a.id, a.status);
      }
      scene.setAgents(agents, t, first && agents.length > 0);
      if (agents.length > 0) first = false;
    },
    setSelected: (id) => {
      selected = id;
    },
    setTasks: (t) => {
      tasks = t;
    },
    setGuestLabel: (label) => {
      guestLabel = label;
    },
    destroy: () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener('click', pick);
    },
  };
}
