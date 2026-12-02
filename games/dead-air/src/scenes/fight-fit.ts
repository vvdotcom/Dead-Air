// Fitting the fight portrait in the picture (the human, 10 Nov 2026: a boss cut off by the frame looks like a bug).
// Pure, so the data test can check every portrait at every band.

/**
 * The portrait's scale at a band: `fill` of the picture height between `top` and the closest feet line, never more
 * than fits between `top` and this band's feet line. Pure (test/fight-fit.test.ts checks the shipped portraits).
 */
export function portraitScale(canvasHeight: number, band: number, p: { y: readonly number[]; fill: readonly number[]; top: number }, size = 1): number {
  const b = Math.max(0, Math.min(p.y.length - 1, band));
  const feet = p.y[b] ?? 0;
  const tallest = Math.max(...p.y) - p.top;
  // `size`: how tall this horror stands against a person (parts.json `size`; a gnome 0.62, the Dial Tone 1.3).
  const want = (p.fill[b] ?? 1) * tallest * size;
  return Math.max(0.05, Math.min(want, feet - p.top) / canvasHeight);
}
