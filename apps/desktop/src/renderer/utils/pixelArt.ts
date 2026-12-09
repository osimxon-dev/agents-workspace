// Small pixel pictures drawn in code (original art, no image files): a grid of letters becomes a CSS box-shadow list,
// one shadow per pixel. Colours are CSS values (theme variables or currentColor), so the art follows the theme.
export type Palette = Readonly<Record<string, string>>;

/** One `x y 0 color` shadow per coloured pixel. '.' and unknown letters stay empty. */
export function pixelShadow(rows: readonly string[], palette: Palette, px: number): string {
  const out: string[] = [];
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const color = palette[row[x]!];
      if (color) out.push(`${x * px}px ${y * px}px 0 ${color}`);
    }
  });
  return out.join(',');
}

/** An inline element `cols * px` by `rows * px` showing the picture. Decorative: hidden from screen readers. */
export function pixelArt(rows: readonly string[], palette: Palette, px: number): HTMLSpanElement {
  const box = document.createElement('span');
  box.className = 'px-art';
  box.setAttribute('aria-hidden', 'true');
  box.style.width = `${Math.max(...rows.map((r) => r.length)) * px}px`;
  box.style.height = `${rows.length * px}px`;
  const dot = document.createElement('i');
  dot.style.width = `${px}px`;
  dot.style.height = `${px}px`;
  dot.style.boxShadow = pixelShadow(rows, palette, px);
  box.append(dot);
  return box;
}
