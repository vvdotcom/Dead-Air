// The stage the game runs on, for scenes that need it (F9 in the Sandbox) and for the test hook.
import type { Stage } from './fit-canvas.ts';

let current: Stage | null = null;

export function setStage(stage: Stage | null): void {
  current = stage;
}

export function getStage(): Stage {
  if (!current) throw new Error('stage not created yet');
  return current;
}

export function maybeStage(): Stage | null {
  return current;
}
