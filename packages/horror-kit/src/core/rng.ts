// Seeded randomness. The RNG state is a plain uint32 kept in the run state, so a run can be
// snapshotted and replayed. The algorithm is injected (RunContext.rng); systems never use ambient randomness.

export interface RngStep {
  value: number;
  state: number;
}

export interface RngAlgorithm {
  readonly name: string;
  /** Turns a seed into the first state. */
  seed(seed: number): number;
  /** Next uint32 value and the new state. */
  next(state: number): RngStep;
}

/** mulberry32: small, fast, good enough for game rolls; 32-bit state. */
export const mulberry32: RngAlgorithm = {
  name: 'mulberry32',
  seed: (seed: number): number => seed >>> 0,
  next(state: number): RngStep {
    const s = (state + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return { value: (t ^ (t >>> 14)) >>> 0, state: s };
  },
};

const RANGE = 2 ** 32;

/** Uniform integer in [0, n), exactly uniform thanks to rejection sampling. */
export function intBelow(alg: RngAlgorithm, state: number, n: number): RngStep {
  if (!Number.isInteger(n) || n < 1 || n > RANGE) throw new RangeError(`intBelow: n must be an integer in 1..2^32, got ${n}`);
  const limit = Math.floor(RANGE / n) * n;
  let current = state;
  for (;;) {
    const step = alg.next(current);
    current = step.state;
    if (step.value < limit) return { value: step.value % n, state: current };
  }
}

/** Parses a seed string (decimal uint32); null when it is not one. */
export function parseSeed(text: string): number | null {
  if (!/^[0-9]{1,10}$/.test(text.trim())) return null;
  const n = Number(text.trim());
  return n <= 0xffffffff ? n : null;
}
