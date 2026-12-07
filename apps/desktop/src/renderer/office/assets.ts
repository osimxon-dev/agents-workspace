// Loads the free prototype art at run time. Nothing here is imported, so a checkout without the (git-ignored) images
// still builds and runs: loadAssets() returns null and the office is drawn by code only.
import type { AssetPack } from '@agentlounge/world';

const BASE = './proto/';

function load(name: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = `${BASE}${name}`;
  });
}

export interface AssetReport {
  loaded: number;
  total: number;
  missing: string[];
}
export let assetReport: AssetReport = { loaded: 0, total: 0, missing: [] };

export async function loadAssets(): Promise<AssetPack | null> {
  const names = [
    'body.png',
    'shadow.png',
    'hairs.png',
    'hairs2.png',
    'office-tilemap.png',
    ...[1, 2, 3, 4, 5, 6].map((n) => `outfit${n}.png`),
  ];
  const imgs = await Promise.all(names.map(load));
  const by = new Map(names.map((n, i) => [n, imgs[i] ?? null] as const));
  const missing = names.filter((n) => !by.get(n));
  assetReport = { loaded: names.length - missing.length, total: names.length, missing };
  document.documentElement.dataset['assets'] = `${assetReport.loaded}/${assetReport.total}`;
  console.info(
    `assets: ${assetReport.loaded}/${assetReport.total} loaded${missing.length ? ` (missing: ${missing.join(', ')})` : ''}`,
  );
  const body = by.get('body.png'),
    hairs = by.get('hairs.png');
  const outfits = [1, 2, 3, 4, 5, 6].map((n) => by.get(`outfit${n}.png`)).filter((x): x is HTMLImageElement => !!x);
  // Characters need the body, one hair sheet and all six outfits (indices matter); otherwise fall back to the code-drawn people.
  if (!body || !hairs || outfits.length !== 6) return null;
  const pack: AssetPack = { body, hairs, outfits, loaded: assetReport.loaded, total: assetReport.total };
  const opt = (n: string): HTMLImageElement | undefined => by.get(n) ?? undefined;
  const h2 = opt('hairs2.png'),
    sh = opt('shadow.png'),
    pr = opt('office-tilemap.png');
  if (h2) pack.hairs2 = h2;
  if (sh) pack.shadow = sh;
  if (pr) pack.props = pr;
  return pack;
}
