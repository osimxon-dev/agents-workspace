import { afterEach, describe, expect, it, vi } from 'vitest';
import { assetReport, loadAssets } from '../src/renderer/office/assets';

function stubImageLoader(failNames: Set<string>) {
  class FakeImage {
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    set src(val: string) {
      const name = val.replace('./proto/', '');
      queueMicrotask(() => {
        if (failNames.has(name)) this.onerror?.();
        else this.onload?.();
      });
    }
  }
  const docEl = { dataset: {} as Record<string, string> };
  vi.stubGlobal('Image', FakeImage);
  vi.stubGlobal('document', { documentElement: docEl });
  vi.spyOn(console, 'info').mockImplementation(() => {});
  return docEl;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('office/assets', () => {
  it('returns full AssetPack including optional sprites when all 11 images load', async () => {
    const docEl = stubImageLoader(new Set());
    const pack = await loadAssets();

    expect(pack).not.toBeNull();
    expect(pack!.outfits).toHaveLength(6);
    expect(pack!.hairs2).toBeDefined();
    expect(pack!.shadow).toBeDefined();
    expect(pack!.props).toBeDefined();
    expect(assetReport).toEqual({ loaded: 11, total: 11, missing: [] });
    expect(docEl.dataset['assets']).toBe('11/11');
  });

  it('returns null when a required asset (e.g. outfit3.png or body.png) fails to load', async () => {
    const docEl = stubImageLoader(new Set(['outfit3.png', 'shadow.png']));
    const pack = await loadAssets();

    expect(pack).toBeNull();
    expect(assetReport.loaded).toBe(9);
    expect(assetReport.total).toBe(11);
    expect(assetReport.missing).toEqual(['shadow.png', 'outfit3.png']);
    expect(docEl.dataset['assets']).toBe('9/11');
  });

  it('still returns AssetPack when only optional assets are missing', async () => {
    stubImageLoader(new Set(['hairs2.png', 'shadow.png', 'office-tilemap.png']));
    const pack = await loadAssets();

    expect(pack).not.toBeNull();
    expect(pack!.hairs2).toBeUndefined();
    expect(pack!.shadow).toBeUndefined();
    expect(pack!.props).toBeUndefined();
    expect(assetReport.loaded).toBe(8);
  });
});
