// Mounts the shared office on one canvas that always fills its container.
import { OfficeRenderer, Scene, hitTest, layoutFor, type BoardTask, type Layout } from '@olam/world';
import type { AgentSession } from '@olam/shared';

export interface OfficeView {
  setAgents(agents: readonly AgentSession[]): void;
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
  const renderer = new OfficeRenderer();
  let layout: Layout = layoutFor(scene, 1, 1);
  let raf = 0;
  let first = true;
  let width = 0, height = 0, dpr = 1;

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
    renderer.render(ctx, scene, layout, now, { reducedMotion: motion.matches, selectedId: selected, font, tasks });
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
    setAgents: (agents) => { scene.setAgents(agents, performance.now(), first && agents.length > 0); if (agents.length > 0) first = false; },
    setSelected: (id) => { selected = id; },
    setTasks: (t) => { tasks = t; },
    destroy: () => { cancelAnimationFrame(raf); ro.disconnect(); canvas.removeEventListener('click', pick); },
  };
}
