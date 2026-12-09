import { afterEach, describe, expect, it, vi } from 'vitest';
import { $, button, el } from '../src/renderer/utils/dom';

function stubDocument() {
  const created: Array<{
    tagName: string;
    className: string;
    textContent: string | null;
    type?: string;
    listeners: Map<string, Array<() => void>>;
    click: () => void;
  }> = [];
  const bySelector = new Map<string, unknown>();

  vi.stubGlobal('document', {
    querySelector: (sel: string) => bySelector.get(sel) ?? null,
    createElement: (tag: string) => {
      const listeners = new Map<string, Array<() => void>>();
      const node = {
        tagName: tag.toUpperCase(),
        className: '',
        textContent: null as string | null,
        type: '',
        listeners,
        addEventListener(event: string, fn: () => void) {
          const list = listeners.get(event) ?? [];
          list.push(fn);
          listeners.set(event, list);
        },
        click() {
          for (const fn of listeners.get('click') ?? []) fn();
        },
      };
      created.push(node);
      return node;
    },
  });

  return { created, bySelector };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('utils/dom', () => {
  it('$ queries document and returns the matching element', () => {
    const { bySelector } = stubDocument();
    const target = { id: 'room-name' };
    bySelector.set('#room-name', target);
    expect($('#room-name')).toBe(target);
  });

  it('el() creates an element with optional className and textContent (including empty string)', () => {
    stubDocument();

    const plain = el('div');
    expect(plain.tagName).toBe('DIV');
    expect(plain.className).toBe('');
    expect(plain.textContent).toBeNull();

    const emptyText = el('span', 'muted', '');
    expect(emptyText.tagName).toBe('SPAN');
    expect(emptyText.className).toBe('muted');
    expect(emptyText.textContent).toBe('');

    const full = el('p', 'warn', 'Careful');
    expect(full.tagName).toBe('P');
    expect(full.className).toBe('warn');
    expect(full.textContent).toBe('Careful');
  });

  it('button() creates a type="button" button and wires click handler', () => {
    stubDocument();
    const onClick = vi.fn();
    const btn = button('Save', 'primary', onClick);

    expect(btn.tagName).toBe('BUTTON');
    expect(btn.type).toBe('button');
    expect(btn.className).toBe('primary');
    expect(btn.textContent).toBe('Save');

    btn.click();
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
