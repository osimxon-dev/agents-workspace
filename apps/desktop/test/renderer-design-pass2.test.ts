// Pure parts of the second design pass: pixel pictures, status icons, arrival animation ids.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { agentStatus } from '@agentlounge/shared';
import { STATUS_ICONS, statusBadge, statusTone } from '../src/renderer/agents/statusBadge';
import { arrivedIds } from '../src/renderer/chat/chatModel';
import { ARTS, ART_PALETTE } from '../src/renderer/utils/arts';
import { fillEmpty } from '../src/renderer/utils/emptyState';
import { pixelArt, pixelShadow } from '../src/renderer/utils/pixelArt';

// A tiny stand-in for the DOM (the project has no jsdom): just what these helpers touch.
class FakeEl {
  className = '';
  textContent = '';
  dataset: Record<string, string> = {};
  style: Record<string, string> = {};
  attrs: Record<string, string> = {};
  children: FakeEl[] = [];
  classList = {
    add: (c: string): void => void (this.className = `${this.className} ${c}`.trim()),
    contains: (c: string): boolean => this.className.split(' ').includes(c),
  };
  setAttribute(k: string, v: string): void {
    this.attrs[k] = v;
  }
  getAttribute(k: string): string | undefined {
    return this.attrs[k];
  }
  append(...n: FakeEl[]): void {
    this.children.push(...n);
  }
  replaceChildren(...n: FakeEl[]): void {
    this.children = n;
    this.textContent = n.map((c) => c.textContent).join('');
  }
}
beforeEach(() => vi.stubGlobal('document', { createElement: () => new FakeEl() }));
afterEach(() => vi.unstubAllGlobals());
const asEl = (e: unknown): FakeEl => e as FakeEl;

describe('pixelShadow', () => {
  it('makes one shadow per coloured pixel and skips empty ones', () => {
    expect(pixelShadow(['a.', '.b'], { a: 'red', b: 'blue' }, 3)).toBe('0px 0px 0 red,3px 3px 0 blue');
    expect(pixelShadow(['..'], { a: 'red' }, 2)).toBe('');
  });
  it('pixelArt is sized by the grid and hidden from screen readers', () => {
    const el = pixelArt(['aaa', 'a..'], { a: 'red' }, 4);
    expect([asEl(el).style['width'], asEl(el).style['height']]).toEqual(['12px', '8px']);
    expect(asEl(el).getAttribute('aria-hidden')).toBe('true');
  });
});

describe('pictures', () => {
  it('every picture is a rectangle and uses only palette letters', () => {
    for (const [name, rows] of [...Object.entries(ARTS), ...Object.entries(STATUS_ICONS)]) {
      expect(new Set(rows.map((r) => r.length)).size, name).toBe(1);
      for (const ch of rows.join('')) expect(ch === '.' || ch in ART_PALETTE || ch === 'a', name).toBe(true);
    }
  });
  it('fillEmpty shows the picture and the text, and can be called again', () => {
    const host = new FakeEl();
    fillEmpty(host as unknown as HTMLElement, 'chat', 'Hello');
    fillEmpty(host as unknown as HTMLElement, 'chat', 'Salom');
    expect(host.children).toHaveLength(2); // picture + line, not stacked up
    expect(host.textContent).toBe('Salom');
    expect(host.className).toContain('empty-state');
  });
});

describe('statusTone', () => {
  it('maps every status to a tone with an icon, and groups them as the owner asked', () => {
    for (const s of agentStatus.options) expect(STATUS_ICONS[statusTone(s)], s).toBeDefined();
    expect(['thinking', 'typing', 'reading', 'running'].map((s) => statusTone(s as never))).toEqual(
      Array(4).fill('work'),
    );
    expect(statusTone('waiting_permission')).toBe('wait');
    expect(statusTone('waiting_input')).toBe('wait');
    expect(statusTone('idle')).toBe('rest');
    expect(statusTone('error')).toBe('bad');
  });
  it('the badge carries the tone and a picture', () => {
    const b = statusBadge('running');
    expect(b.dataset['tone']).toBe('work');
    expect(asEl(b).children).toHaveLength(1);
  });
});

describe('arrivedIds', () => {
  it('only messages not on screen yet play the animation', () => {
    expect([...arrivedIds(new Set(['a', 'b']), [{ id: 'a' }, { id: 'b' }, { id: 'c' }])]).toEqual(['c']);
    expect(arrivedIds(new Set(), []).size).toBe(0);
  });
});
