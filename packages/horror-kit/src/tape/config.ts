// The numbers tape-core reads from the game config, and the cost of recording (Req 2.2, design D5).
import type { DateStampConfig, GameConfig } from '../data/types.ts';
import { tidy } from '../meters/bounds.ts';

export interface TapeConfig {
  /** Samples per game second (`meters.tape.samplesPerSecond`). */
  samplesPerSecond: number;
  gameSecondsPerRealSecond: number;
  /** Battery per real second of recording (`meters.battery.drainPerSecond.recording`). */
  batteryPerRealSecond: number;
  /** Noise per real second of recording (`noise.recordPerSecond`). */
  noisePerRealSecond: number;
  exposurePerEntityMinute: number;
  /** `clock.start`, the time of day of game second 0. */
  clockStart: string;
  stamp: DateStampConfig;
}

export function tapeConfig(game: GameConfig): TapeConfig {
  return {
    samplesPerSecond: game.meters.tape.samplesPerSecond,
    gameSecondsPerRealSecond: game.clock.gameSecondsPerRealSecond,
    batteryPerRealSecond: game.meters.battery.drainPerSecond.recording,
    noisePerRealSecond: game.noise.recordPerSecond,
    exposurePerEntityMinute: game.meters.static.exposurePerEntityMinute,
    clockStart: game.clock.start,
    stamp: game.dateStamp,
  };
}

export interface RecordingCost {
  battery: number;
  tapeMinutes: number;
  noise: number;
}

/** What `gameSeconds` of recording costs: battery and noise per real second, tape in game minutes. */
export function recordingCost(cfg: TapeConfig, gameSeconds: number): RecordingCost {
  const real = gameSeconds / cfg.gameSecondsPerRealSecond;
  return {
    battery: tidy(cfg.batteryPerRealSecond * real),
    tapeMinutes: tidy(gameSeconds / 60),
    noise: tidy(cfg.noisePerRealSecond * real),
  };
}

/** Game seconds that can still be recorded before the battery or the cassette reaches 0. */
export function recordLimitSeconds(cfg: TapeConfig, battery: number, tapeMinutes: number): number {
  const byTape = Math.max(0, tapeMinutes * 60);
  const byBattery = cfg.batteryPerRealSecond > 0 ? Math.max(0, (battery / cfg.batteryPerRealSecond) * cfg.gameSecondsPerRealSecond) : Number.POSITIVE_INFINITY;
  return tidy(Math.min(byTape, byBattery));
}
