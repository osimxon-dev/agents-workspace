// Mouse on the office canvas: sub-agent tips, the worker card, and the furniture that reacts to a click.
import { propAt, type Layout, type OfficeRenderer, type Scene } from '@agentlounge/world';
import type { AgentSession } from '@agentlounge/shared';
import type { AgentCard } from './agentCard';
import type { SubagentHit } from './subagents';
import type { SubagentTip } from './subagentTip';
import { subagentAt } from './subagents';

export interface PointerDeps {
  canvas: HTMLCanvasElement;
  renderer: OfficeRenderer;
  scene: Scene;
  layout: () => Layout;
  subHits: () => SubagentHit[];
  tip: SubagentTip;
  card: AgentCard;
  agentOf: (id: string) => AgentSession | undefined;
  isGuest: (id: string) => boolean;
  /** The existing select path: opens the terminal, or the info view for a guest. */
  onSelect: (id: string | null) => void;
}

export interface Pointer {
  /** Forget a pinned sub-agent tip. */
  unpin(): void;
  destroy(): void;
}

export function attachPointer(d: PointerDeps): Pointer {
  let pinned = false;
  const at = (e: MouseEvent): { x: number; y: number } => {
    const r = d.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const click = (e: MouseEvent): void => {
    const { x, y } = at(e);
    const sub = subagentAt(d.subHits(), x, y);
    pinned = !!sub;
    if (sub) return d.tip.show(sub, x, y);
    d.tip.hide();
    if (d.renderer.pokeCatAt(d.layout(), x, y, performance.now())) return;
    const prop = propAt(d.layout(), x, y);
    const id = d.renderer.hit(d.scene, d.layout(), x, y);
    if (prop && !id) {
      d.renderer.fx.poke(prop, performance.now(), d.renderer.tvOn);
      return;
    }
    const a = id ? d.agentOf(id) : undefined;
    if (id && a && !d.isGuest(id)) return d.card.show(a, d.renderer.roomOf(id, d.layout()), x, y);
    d.card.hide();
    d.onSelect(id); // a guest opens its info view; empty floor clears the selection
  };
  const move = (e: MouseEvent): void => {
    const { x, y } = at(e);
    const id = d.renderer.hit(d.scene, d.layout(), x, y);
    d.canvas.style.cursor =
      id || propAt(d.layout(), x, y) || d.renderer.catAt(d.layout(), x, y) ? 'pointer' : 'default';
    if (pinned) return;
    const sub = subagentAt(d.subHits(), x, y);
    if (sub) d.tip.show(sub, x, y);
    else d.tip.hide();
    const a = !sub && id && !d.isGuest(id) ? d.agentOf(id) : undefined;
    d.card.hover(a ?? null, a ? d.renderer.roomOf(a.id, d.layout()) : null, x, y);
  };
  const leave = (): void => {
    if (!pinned) d.tip.hide();
    d.card.hover(null, null, 0, 0);
  };
  d.canvas.addEventListener('click', click);
  d.canvas.addEventListener('mousemove', move);
  d.canvas.addEventListener('mouseleave', leave);
  return {
    unpin: () => {
      pinned = false;
      d.tip.hide();
    },
    destroy: () => {
      d.canvas.removeEventListener('click', click);
      d.canvas.removeEventListener('mousemove', move);
      d.canvas.removeEventListener('mouseleave', leave);
    },
  };
}
