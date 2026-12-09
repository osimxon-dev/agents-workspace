import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderGuest } from '../src/renderer/panels/guest';
import { DICTS, setLocale } from '../src/renderer/i18n';
import { AgentStore } from '../src/renderer/state/store';

class FakeEl {
  tagName: string;
  className = '';
  textContent: string | null = null;
  children: FakeEl[] = [];

  constructor(tag: string) {
    this.tagName = tag.toUpperCase();
  }

  append(...nodes: FakeEl[]): void {
    this.children.push(...nodes);
  }

  replaceChildren(...nodes: FakeEl[]): void {
    this.children = [...nodes];
  }
}

afterEach(() => {
  setLocale('uz');
  vi.unstubAllGlobals();
});

describe('panels/guest', () => {
  it('renders gone message when guest is not in store', () => {
    setLocale('en');
    vi.stubGlobal('document', { createElement: (tag: string) => new FakeEl(tag) });

    const title = new FakeEl('h2');
    const body = new FakeEl('div');
    const store = new AgentStore();

    renderGuest(
      {
        title: title as unknown as HTMLElement,
        body: body as unknown as HTMLElement,
        store,
      },
      'missing-guest',
    );

    expect(title.textContent).toBe(DICTS.en['guest.title']);
    const wrap = body.children[0]!;
    expect(wrap.children).toHaveLength(1);
    expect(wrap.children[0]!.textContent).toBe(DICTS.en['guest.gone']);
  });

  it('renders guest facts and note when guest exists in store', () => {
    setLocale('en');
    vi.stubGlobal('document', { createElement: (tag: string) => new FakeEl(tag) });

    const title = new FakeEl('h2');
    const body = new FakeEl('div');
    const store = new AgentStore();
    store.apply({
      v: 1,
      seq: 1,
      ts: new Date().toISOString(),
      type: 'guests.updated',
      payload: {
        guests: [
          {
            id: 'g-1',
            name: 'Claude CLI #2',
            projectPath: '/tmp/repo',
            lastActiveAt: new Date(Date.now() - 30_000).toISOString(),
          },
        ],
      },
    });

    renderGuest(
      {
        title: title as unknown as HTMLElement,
        body: body as unknown as HTMLElement,
        store,
      },
      'g-1',
    );

    expect(title.textContent).toBe('Claude CLI #2');
    const wrap = body.children[0]!;
    const dl = wrap.children[0]!;
    expect(dl.tagName).toBe('DL');
    const dds = dl.children.filter((n) => n.tagName === 'DD').map((n) => n.textContent);
    expect(dds[0]).toBe(`↗ ${DICTS.en['guest.tag']}`);
    expect(dds[1]).toBe('Claude CLI #2');
    expect(dds[2]).toBe('/tmp/repo');
    expect(dds[3]).toContain('·');
    expect(wrap.children[1]!.textContent).toBe(DICTS.en['guest.note']);
  });
});
