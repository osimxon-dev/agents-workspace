// Short-lived effects and the time of day. Pure state with an injected clock: the renderer asks "how old is this effect".
import type { PropName } from './layout.js';

/** How long each effect lasts, in milliseconds. */
export const FX_MS = { coffee: 3200, radio: 6000, tv: 9000, celebrate: 3400, alarm: 2800 } as const;

export class Effects {
  private pokes = new Map<PropName, number>();
  private tvForce: boolean | null = null;
  private done = new Map<string, number>();
  private alarms = new Map<string, number>();

  /** A click on the coffee machine, the radio or the TV. */
  poke(prop: PropName, now: number, tvWatching = false): void {
    if (prop === 'tv') {
      const on = this.tvForce ?? tvWatching;
      this.tvForce = !on;
      this.pokes.set('tv', now);
      return;
    }
    this.pokes.set(prop, now);
  }

  /** Milliseconds since the click while the effect is still playing, otherwise null. */
  age(prop: Exclude<PropName, 'tv'>, now: number): number | null {
    const t = this.pokes.get(prop);
    return t === undefined || now - t >= FX_MS[prop] || now < t ? null : now - t;
  }

  /** The TV is on when somebody sits in front of it, unless a click switched it. A click is forgotten when the sofa empties. */
  tvOn(watching: boolean): boolean {
    if (!watching && this.tvForce === false) this.tvForce = null;
    return this.tvForce ?? watching;
  }

  celebrate(id: string, now: number): void {
    this.done.set(id, now);
  }
  alarm(id: string, now: number): void {
    this.alarms.set(id, now);
  }
  celebrateAge(id: string, now: number): number | null {
    return ageOf(this.done.get(id), now, FX_MS.celebrate);
  }
  alarmAge(id: string, now: number): number | null {
    return ageOf(this.alarms.get(id), now, FX_MS.alarm);
  }
}

function ageOf(t: number | undefined, now: number, span: number): number | null {
  return t === undefined || now - t >= span || now < t ? null : now - t;
}

/** Daylight from 0 (night) to 1 (day) for an hour of the day (0..24, fractions allowed). Smooth at dawn and dusk. */
export function daylight(hour: number): number {
  const h = ((hour % 24) + 24) % 24;
  const ramp = (a: number, b: number, x: number): number => Math.min(1, Math.max(0, (x - a) / (b - a)));
  const smooth = (x: number): number => x * x * (3 - 2 * x);
  if (h < 12) return smooth(ramp(5.5, 8.5, h));
  return 1 - smooth(ramp(17, 20.5, h));
}

/** The hour of the day on the computer's clock, with minutes as a fraction. */
export function clockHour(d: Date = new Date()): number {
  return d.getHours() + d.getMinutes() / 60;
}
