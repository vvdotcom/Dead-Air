// A generic 16-colour test theme with camcorder ramps. The colours are test values, not game data.
export const KEYS = ['K', 'D1', 'D2', 'D3', 'D4', 'D5', 'T1', 'T2', 'C1', 'C2', 'R0', 'R1', 'R2', 'R3', 'A0', 'A1'] as const;

/** Grey steps 0, 16, ... 144 for the neutrals; reds and ambers on their own channel. */
const HEX = [
  '#000000', '#101010', '#202020', '#303030', '#404040', '#505060', '#606070', '#707080', '#808090', '#9090a0',
  '#400000', '#800000', '#c00000', '#ff0000', '#404000', '#808000',
] as const;

const NEUTRAL = KEYS.slice(0, 10);
const up = (k: string): string => {
  const i = NEUTRAL.indexOf(k as (typeof NEUTRAL)[number]);
  if (i >= 0) return NEUTRAL[Math.min(i + 1, NEUTRAL.length - 1)] as string;
  return k === 'R0' ? 'R1' : k === 'R1' ? 'R2' : k === 'R2' || k === 'R3' ? 'R3' : 'A1';
};
const down = (k: string): string => {
  const i = NEUTRAL.indexOf(k as (typeof NEUTRAL)[number]);
  if (i >= 0) return NEUTRAL[Math.max(i - 1, 0)] as string;
  return k === 'R3' ? 'R2' : k === 'R2' ? 'R1' : k === 'R1' ? 'R0' : k === 'A1' ? 'A0' : 'K';
};
const map = (f: (k: string) => string): Record<string, string> => Object.fromEntries(KEYS.map((k) => [k, f(k)]));

export const MONO = ['K', 'D2', 'D4', 'T1', 'C1'] as const;
const toMono = (k: string): string => {
  const i = NEUTRAL.indexOf(k as (typeof NEUTRAL)[number]);
  if (i >= 0) return MONO[Math.min(Math.floor(i / 2), MONO.length - 1)] as string;
  return k === 'R3' || k === 'A1' ? 'T1' : 'D2';
};

export function themeJson(): Record<string, unknown> {
  return {
    name: 'fixture-tv',
    capture: 'camcorder',
    live: 'mono',
    tape: 'colour',
    palette: Object.fromEntries(KEYS.map((k, i) => [k, HEX[i]])),
    ramps: {
      mono: [...MONO],
      live: map(toMono),
      LIGHT: map(up),
      DARK: map(down),
      HEAD: map((k) => up(up(k))),
      SODIUM: map((k) => (NEUTRAL.includes(k as (typeof NEUTRAL)[number]) ? 'A1' : k)),
      RED: map((k) => (k.startsWith('R') ? up(k) : 'R1')),
    },
  };
}
