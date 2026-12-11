// The badge that says which AI tool a worker runs: every provider has a name, a colour in both themes and a style rule,
// and the chip carries the tool's name as text, so colour is never the only signal.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { agentProviders } from '@teamhouse/shared';
import { dark, light } from '@teamhouse/tokens';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { providerBadge, providerName } from '../src/renderer/agents/providerBadge';

const css = readFileSync(join(__dirname, '../src/renderer/styles/agents.css'), 'utf8');

interface FakeNode {
  className: string;
  title: string;
  dataset: Record<string, string>;
  attrs: Record<string, string>;
  children: Array<FakeNode | string>;
  setAttribute(name: string, value: string): void;
  append(...nodes: Array<FakeNode | string>): void;
}

function stubDocument(): void {
  vi.stubGlobal('document', {
    createElement: (): FakeNode => ({
      className: '',
      title: '',
      dataset: {},
      attrs: {},
      children: [],
      setAttribute(name, value) {
        this.attrs[name] = value;
      },
      append(...nodes) {
        this.children.push(...nodes);
      },
    }),
  });
}

describe('provider badge', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('names every provider, and a worker saved without one is a Claude worker', () => {
    expect(agentProviders.map((p) => providerName(p))).toEqual(['Claude', 'Codex', 'Gemini', 'Antigravity']);
    expect(providerName(undefined)).toBe('Claude');
  });

  it('has a colour in both themes and a style rule for every provider', () => {
    for (const p of agentProviders) {
      const token = `provider${p[0]!.toUpperCase()}${p.slice(1)}` as keyof typeof light;
      expect(light[token], p).toMatch(/^#[0-9a-f]{6}$/);
      expect(dark[token], p).toMatch(/^#[0-9a-f]{6}$/);
      expect(css).toContain(`.provider-badge[data-provider='${p}']`);
      expect(css).toContain(`var(--color-provider-${p})`);
    }
  });

  it('builds a chip with a decorative square and the tool name as text', () => {
    stubDocument();
    const chip = providerBadge('codex') as unknown as FakeNode;
    expect(chip.className).toBe('provider-badge');
    expect(chip.dataset['provider']).toBe('codex');
    expect(chip.title).toContain('Codex');
    const [square, name] = chip.children as [FakeNode, string];
    expect(square.className).toBe('provider-square');
    expect(square.attrs['aria-hidden']).toBe('true');
    expect(name).toBe('Codex');
  });

  it('shows a Claude chip for a worker without a provider', () => {
    stubDocument();
    const chip = providerBadge(undefined) as unknown as FakeNode;
    expect(chip.dataset['provider']).toBe('claude');
    expect(chip.children[1]).toBe('Claude');
  });
});
