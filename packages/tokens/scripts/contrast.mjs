// WCAG 2.2 contrast check for every colour pair the design uses. Exits 1 on failure.
import { light, dark } from '../src/index.ts';

const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const surfaces = ['bg', 'surface', 'surface2'];
const textOnSurfaces = [
  'text',
  'textMuted',
  'accent',
  'danger',
  'warning',
  'success',
  'info',
  'statusIdle',
  'statusThinking',
  'statusTalking',
  'statusWorking',
  'statusReviewing',
  'statusBlocked',
];
const pairs = [
  ...textOnSurfaces.flatMap((fg) => surfaces.map((bg) => [fg, bg, 4.5])),
  ...['accent', 'danger', 'warning', 'success', 'info'].flatMap((n) => [
    ['text', `${n}Soft`, 4.5],
    ['textMuted', `${n}Soft`, 4.5],
    [n, `${n}Soft`, 4.5],
  ]),
  // A selected control keeps its status label.
  ...textOnSurfaces.filter((n) => n.startsWith('status')).map((n) => [n, 'accentSoft', 4.5]),
  ['onAccent', 'accent', 4.5],
  ['onDanger', 'danger', 4.5],
  // Non-text contrast: control borders and the focus ring.
  ...surfaces.flatMap((bg) => [
    ['borderStrong', bg, 3],
    ['focus', bg, 3],
  ]),
  // Provider squares on worker badges, also on a selected row.
  ...['providerClaude', 'providerCodex', 'providerGemini', 'providerAgy'].flatMap((p) =>
    [...surfaces, 'accentSoft'].map((bg) => [p, bg, 3]),
  ),
];

let failed = 0;
for (const [name, theme] of Object.entries({ light, dark })) {
  let min = { value: Infinity };
  for (const [fg, bg, need] of pairs) {
    const value = ratio(theme[fg], theme[bg]);
    if (value < need) {
      failed++;
      console.log(`FAIL ${name} ${fg} on ${bg}: ${value.toFixed(2)} < ${need}`);
    }
    if (need === 4.5 && value < min.value) min = { value, fg, bg };
  }
  console.log(
    `${name}: ${pairs.length} pairs checked, lowest text ratio ${min.value.toFixed(2)} (${min.fg} on ${min.bg})`,
  );
}
console.log(failed ? `${failed} failing pairs` : 'all pairs pass WCAG AA');
process.exit(failed ? 1 : 0);
