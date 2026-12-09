import { afterEach, describe, expect, it, vi } from 'vitest';
import { setupMenu } from '../src/renderer/app/menu';
import type { Panels } from '../src/renderer/panels/panels';

interface FakeNode {
  hidden: boolean;
  checked: boolean;
  dataset: Record<string, string>;
  attrs: Record<string, string>;
  focused: number;
  setAttribute(k: string, v: string): void;
  focus(): void;
  addEventListener(ev: string, fn: (e?: unknown) => void): void;
  trigger(ev: string, eventObj?: unknown): void;
  closest(sel: string): FakeNode | null;
}

function makeNode(dataset: Record<string, string> = {}, inMenuWrap = false): FakeNode {
  const listeners = new Map<string, Array<(e?: unknown) => void>>();
  const node: FakeNode = {
    hidden: false,
    checked: false,
    dataset,
    attrs: {},
    focused: 0,
    setAttribute(k: string, v: string) {
      node.attrs[k] = v;
    },
    focus() {
      node.focused++;
    },
    addEventListener(ev: string, fn: (e?: unknown) => void) {
      const list = listeners.get(ev) ?? [];
      list.push(fn);
      listeners.set(ev, list);
    },
    trigger(ev: string, eventObj?: unknown) {
      for (const fn of listeners.get(ev) ?? []) fn(eventObj);
    },
    closest(sel: string) {
      return sel === '.menu-wrap' && inMenuWrap ? node : null;
    },
  };
  return node;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('app/menu', () => {
  it('opens panels, toggles menu, switches locale, forwards checkboxes, and closes on Escape or outside click', () => {
    const nodes = new Map<string, FakeNode>([
      ['#menu-changes', makeNode()],
      ['#menu-timeline', makeNode()],
      ['#menu-history', makeNode()],
      ['#menu-welcome', makeNode()],
      ['#menu-doctor', makeNode()],
      ['#menu-about', makeNode()],
      ['#menu', makeNode()],
      ['#btn-menu', makeNode()],
      ['#menu-notifications', makeNode()],
      ['#menu-sounds', makeNode()],
    ]);
    nodes.get('#menu')!.hidden = true;
    const langButtons = [makeNode({ lang: 'uz' }), makeNode({ lang: 'en' })];
    const docListeners = new Map<string, Array<(e: unknown) => void>>();

    vi.stubGlobal('document', {
      querySelector: (sel: string) => nodes.get(sel) ?? null,
      querySelectorAll: (sel: string) => (sel === '[data-lang]' ? langButtons : []),
      addEventListener(ev: string, fn: (e: unknown) => void) {
        const list = docListeners.get(ev) ?? [];
        list.push(fn);
        docListeners.set(ev, list);
      },
    });

    const panels = { open: vi.fn() } as unknown as Panels;
    const chooseLocale = vi.fn();
    const toggleNotifications = vi.fn();
    const toggleSounds = vi.fn();

    const openWelcome = vi.fn();
    setupMenu(panels, chooseLocale, toggleNotifications, toggleSounds, openWelcome);

    const menu = nodes.get('#menu')!;
    const menuBtn = nodes.get('#btn-menu')!;

    // Toggle menu open and closed via menu button.
    menuBtn.trigger('click');
    expect(menu.hidden).toBe(false);
    expect(menuBtn.attrs['aria-expanded']).toBe('true');

    // Clicking a panel item closes menu and opens that panel.
    nodes.get('#menu-changes')!.trigger('click');
    expect(menu.hidden).toBe(true);
    expect(panels.open).toHaveBeenCalledWith('changes');

    menuBtn.trigger('click');
    nodes.get('#menu-timeline')!.trigger('click');
    expect(panels.open).toHaveBeenCalledWith('timeline');

    nodes.get('#menu-history')!.trigger('click');
    expect(panels.open).toHaveBeenCalledWith('history');

    // "Getting started" opens the first-open screen by hand and closes the menu.
    menuBtn.trigger('click');
    nodes.get('#menu-welcome')!.trigger('click');
    expect(openWelcome).toHaveBeenCalledTimes(1);
    expect(menu.hidden).toBe(true);

    nodes.get('#menu-doctor')!.trigger('click');
    expect(panels.open).toHaveBeenCalledWith('doctor');

    nodes.get('#menu-about')!.trigger('click');
    expect(panels.open).toHaveBeenCalledWith('about');

    // Language button calls chooseLocale, closes menu, and focuses menuBtn.
    menuBtn.trigger('click');
    langButtons[1]!.trigger('click');
    expect(chooseLocale).toHaveBeenCalledWith('en');
    expect(menu.hidden).toBe(true);
    expect(menuBtn.focused).toBe(1);

    // Checkboxes forward checked state.
    const notif = nodes.get('#menu-notifications')!;
    notif.checked = true;
    notif.trigger('change', { currentTarget: notif });
    expect(toggleNotifications).toHaveBeenCalledWith(true);

    const sounds = nodes.get('#menu-sounds')!;
    sounds.checked = false;
    sounds.trigger('change', { currentTarget: sounds });
    expect(toggleSounds).toHaveBeenCalledWith(false);

    // Escape closes open menu and restores focus.
    menuBtn.trigger('click');
    for (const fn of docListeners.get('keydown') ?? []) fn({ key: 'Escape' });
    expect(menu.hidden).toBe(true);
    expect(menuBtn.focused).toBe(2);

    // Click inside .menu-wrap keeps menu open; click outside closes it.
    menuBtn.trigger('click');
    const insideTarget = makeNode({}, true);
    for (const fn of docListeners.get('click') ?? []) fn({ target: insideTarget });
    expect(menu.hidden).toBe(false);

    const outsideTarget = makeNode({}, false);
    for (const fn of docListeners.get('click') ?? []) fn({ target: outsideTarget });
    expect(menu.hidden).toBe(true);
  });
});
