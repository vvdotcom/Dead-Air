// One side-view character: position, facing and animation role. Pure and allocation-free: stepWalker and walkerView
// update the objects they are given, so a scene can call them every frame (performance.md rule 6).
//
// Facing is the way the camera points (spec exploration D4). Not recording, walking the other way turns first. While
// recording the facing is locked: walking against it walks backwards (`walkRecordBack`). `turn` (Q) turns in place in
// any mode. Running is walking at `runSpeed`, and only when not recording.

export type Facing = 'left' | 'right';
export type WalkerRole = 'idle' | 'walk' | 'turn' | 'record' | 'walkRecord' | 'walkRecordBack';
export type Gait = 'still' | 'walk' | 'run';

export interface WalkerConfig {
  /** Logical pixels per second. */
  speed: number;
  /** Logical pixels per second while running (default `speed`). */
  runSpeed?: number;
  minX: number;
  maxX: number;
  /** How long a turn lasts (the turn animation's frames / frameRate). */
  turnSeconds: number;
  /** The way the sprite sheet is drawn. */
  sheetFacing: Facing;
  /** The way the walk-record-back frames face in the sheet (default: opposite to `sheetFacing`). */
  backFacing?: Facing;
}

export interface WalkerInput {
  left: boolean;
  right: boolean;
  record: boolean;
  /** Run is held. */
  run?: boolean;
  /** Turn round in place: true for the one frame the key went down. */
  turn?: boolean;
}

export interface WalkerState {
  x: number;
  facing: Facing;
  role: WalkerRole;
  turnLeft: number;
  turnTo: Facing | null;
  /** Direction moved in the last step: -1 left, 1 right, 0 none. */
  moveDir: -1 | 0 | 1;
  gait: Gait;
}

export interface WalkerView {
  role: WalkerRole;
  /** Play the turn animation backwards (turning back to the sheet's facing). */
  reverse: boolean;
  /** Mirror the sprite. */
  flipX: boolean;
  /** Animation speed: runSpeed / speed while running, else 1. */
  timeScale: number;
}

export function opposite(f: Facing): Facing {
  return f === 'left' ? 'right' : 'left';
}

export function newWalker(x: number, facing: Facing): WalkerState {
  return { x, facing, role: 'idle', turnLeft: 0, turnTo: null, moveDir: 0, gait: 'still' };
}

export function newWalkerView(): WalkerView {
  return { role: 'idle', reverse: false, flipX: false, timeScale: 1 };
}

function startTurn(s: WalkerState, to: Facing, cfg: WalkerConfig): boolean {
  if (cfg.turnSeconds <= 0) {
    s.facing = to;
    return false;
  }
  s.turnTo = to;
  s.turnLeft = cfg.turnSeconds;
  s.role = 'turn';
  s.moveDir = 0;
  s.gait = 'still';
  return true;
}

/** Advances the walker by `dt` seconds. Updates `s` in place and returns it. */
export function stepWalker(s: WalkerState, input: WalkerInput, dt: number, cfg: WalkerConfig): WalkerState {
  const step = Number.isFinite(dt) && dt > 0 ? dt : 0;

  if (s.turnTo !== null) {
    s.moveDir = 0;
    s.gait = 'still';
    s.turnLeft -= step;
    if (s.turnLeft > 0) {
      s.role = 'turn';
      return s;
    }
    s.facing = s.turnTo;
    s.turnTo = null;
    s.turnLeft = 0;
    // The step that finishes a turn doesn't move; the role comes from the input below.
    s.role = input.record ? 'record' : 'idle';
    const after = direction(input);
    if (after !== 0 && facingOf(after) === s.facing) s.role = input.record ? 'walkRecord' : 'walk';
    return s;
  }

  if (input.turn === true && startTurn(s, opposite(s.facing), cfg)) return s;

  const dir = direction(input);
  // Not recording, the other way turns first; recording keeps the facing (D4).
  if (dir !== 0 && facingOf(dir) !== s.facing && !input.record && startTurn(s, facingOf(dir), cfg)) return s;

  const back = dir !== 0 && facingOf(dir) !== s.facing;
  const running = input.run === true && !input.record && !back;
  const speed = running ? (cfg.runSpeed ?? cfg.speed) : cfg.speed;
  let moving = false;
  if (dir !== 0) {
    const atEdge = dir < 0 ? s.x <= cfg.minX : s.x >= cfg.maxX;
    if (!atEdge) {
      s.x = Math.min(cfg.maxX, Math.max(cfg.minX, s.x + dir * speed * step));
      moving = true;
    }
  }
  s.moveDir = moving ? dir : 0;
  s.gait = moving ? (running ? 'run' : 'walk') : 'still';
  if (moving) s.role = input.record ? (back ? 'walkRecordBack' : 'walkRecord') : 'walk';
  else s.role = input.record ? 'record' : 'idle';
  return s;
}

/** How to draw the walker. Writes `out` and returns it. */
export function walkerView(s: WalkerState, cfg: WalkerConfig, out: WalkerView): WalkerView {
  out.role = s.role;
  out.timeScale = s.gait === 'run' && cfg.runSpeed !== undefined && cfg.speed > 0 ? cfg.runSpeed / cfg.speed : 1;
  if (s.turnTo !== null) {
    out.reverse = s.turnTo === cfg.sheetFacing;
    out.flipX = false;
  } else if (s.role === 'walkRecordBack') {
    out.reverse = false;
    out.flipX = s.facing !== (cfg.backFacing ?? opposite(cfg.sheetFacing));
  } else {
    out.reverse = false;
    out.flipX = s.facing !== cfg.sheetFacing;
  }
  return out;
}

function direction(input: WalkerInput): -1 | 0 | 1 {
  if (input.left === input.right) return 0;
  return input.left ? -1 : 1;
}

function facingOf(dir: -1 | 1): Facing {
  return dir < 0 ? 'left' : 'right';
}
