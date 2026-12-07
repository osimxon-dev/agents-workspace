import { dismissWelcome } from '../helpers/app';
import { expect, test } from '../helpers/test';

test('the office canvas is sized to its box and has a drawn picture', async ({ launch }) => {
  const { page } = await launch();
  await dismissWelcome(page);
  const canvas = page.locator('#office');
  await expect(canvas).toBeVisible();
  // The canvas follows its container (ResizeObserver) at the screen's pixel ratio.
  await expect
    .poll(() =>
      canvas.evaluate((c: HTMLCanvasElement) => {
        const r = c.getBoundingClientRect();
        return c.width > 0 && c.height > 0 && c.width === Math.floor(Math.floor(r.width) * devicePixelRatio);
      }),
    )
    .toBe(true);
  // A drawn room, not a blank or single-colour surface: every sampled pixel opaque and many different colours.
  // Frames come from requestAnimationFrame, so poll until one has been painted.
  await expect
    .poll(() =>
      canvas.evaluate((c: HTMLCanvasElement) => {
        const { data } = c.getContext('2d')!.getImageData(0, 0, c.width, c.height);
        const colours = new Set<number>();
        for (let i = 0; i < data.length; i += 4 * 7) {
          // every 7th pixel is plenty
          if (data[i + 3] !== 255) return 0;
          colours.add((data[i]! << 16) | (data[i + 1]! << 8) | data[i + 2]!);
        }
        return colours.size;
      }),
    )
    .toBeGreaterThan(8);
});
