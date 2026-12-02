import { describe, expect, it } from 'vitest';
import { newWalker, newWalkerView, opposite, stepWalker, walkerView, type WalkerConfig, type WalkerInput } from './side-walker.ts';

const cfg: WalkerConfig = { speed: 100, minX: 50, maxX: 950, turnSeconds: 0.375, sheetFacing: 'right' };
const none: WalkerInput = { left: false, right: false, record: false };
const right: WalkerInput = { left: false, right: true, record: false };
const left: WalkerInput = { left: true, right: false, record: false };

describe('stepWalker', () => {
  it('stands idle with no input', () => {
    const s = stepWalker(newWalker(500, 'right'), none, 0.1, cfg);
    expect(s).toMatchObject({ x: 500, facing: 'right', role: 'idle' });
  });

  it('walks right by speed × dt', () => {
    const s = stepWalker(newWalker(500, 'right'), right, 0.5, cfg);
    expect(s).toMatchObject({ x: 550, role: 'walk' });
  });

  it('walks left by speed × dt when already facing left', () => {
    const s = stepWalker(newWalker(500, 'left'), left, 0.25, cfg);
    expect(s).toMatchObject({ x: 475, role: 'walk', facing: 'left' });
  });

  it('stands when both directions are held', () => {
    expect(stepWalker(newWalker(500, 'right'), { left: true, right: true, record: false }, 0.5, cfg)).toMatchObject({ x: 500, role: 'idle' });
  });

  it('clamps at both edges and stands while pushing against them', () => {
    const r = stepWalker(newWalker(940, 'right'), right, 1, cfg);
    expect(r).toMatchObject({ x: 950, role: 'walk' });
    expect(stepWalker(r, right, 0.1, cfg)).toMatchObject({ x: 950, role: 'idle' });
    const l = stepWalker(newWalker(60, 'left'), left, 1, cfg);
    expect(l).toMatchObject({ x: 50, role: 'walk' });
    expect(stepWalker(l, { ...left, record: true }, 0.1, cfg)).toMatchObject({ x: 50, role: 'record' });
  });

  it('turns before walking the other way, without moving, for turnSeconds', () => {
    const s = newWalker(500, 'right');
    stepWalker(s, left, 0.1, cfg);
    expect(s).toMatchObject({ x: 500, role: 'turn', facing: 'right', turnTo: 'left' });
    stepWalker(s, left, 0.2, cfg);
    expect(s).toMatchObject({ x: 500, role: 'turn', facing: 'right' });
    stepWalker(s, left, 0.2, cfg);
    expect(s).toMatchObject({ x: 500, role: 'walk', facing: 'left', turnTo: null });
    stepWalker(s, left, 0.1, cfg);
    expect(s.x).toBeCloseTo(490, 10);
  });

  it('finishes a turn even if the key is released', () => {
    const s = newWalker(500, 'right');
    stepWalker(s, left, 0.01, cfg);
    stepWalker(s, none, 0.5, cfg);
    expect(s).toMatchObject({ x: 500, role: 'idle', facing: 'left', turnTo: null });
  });

  it('flips at once when turnSeconds is 0', () => {
    const s = stepWalker(newWalker(500, 'right'), left, 0.1, { ...cfg, turnSeconds: 0 });
    expect(s).toMatchObject({ facing: 'left', role: 'walk' });
    expect(s.x).toBeCloseTo(490, 10);
  });

  it('records standing and walking', () => {
    expect(stepWalker(newWalker(500, 'right'), { ...none, record: true }, 0.1, cfg).role).toBe('record');
    expect(stepWalker(newWalker(500, 'right'), { ...right, record: true }, 0.1, cfg).role).toBe('walkRecord');
  });

  it('treats NaN and negative dt as 0', () => {
    expect(stepWalker(newWalker(500, 'right'), right, Number.NaN, cfg).x).toBe(500);
    expect(stepWalker(newWalker(500, 'right'), right, -1, cfg).x).toBe(500);
  });
});

describe('stepWalker: running, recording and Q (spec exploration D4)', () => {
  const run: WalkerConfig = { ...cfg, runSpeed: 200, backFacing: 'left' };

  it('runs at runSpeed when not recording, and reports the gait', () => {
    const s = stepWalker(newWalker(500, 'right'), { ...right, run: true }, 0.5, run);
    expect(s).toMatchObject({ x: 600, role: 'walk', gait: 'run', moveDir: 1 });
    expect(stepWalker(newWalker(500, 'right'), right, 0.5, run)).toMatchObject({ x: 550, gait: 'walk' });
    expect(stepWalker(newWalker(500, 'right'), none, 0.5, run)).toMatchObject({ gait: 'still', moveDir: 0 });
  });

  it('never runs while recording', () => {
    expect(stepWalker(newWalker(500, 'right'), { ...right, run: true, record: true }, 0.5, run)).toMatchObject({ x: 550, role: 'walkRecord', gait: 'walk' });
  });

  it('keeps the facing while recording: walking against it walks backwards at walk speed', () => {
    const s = stepWalker(newWalker(500, 'left'), { ...right, record: true, run: true }, 0.5, run);
    expect(s).toMatchObject({ x: 550, facing: 'left', role: 'walkRecordBack', moveDir: 1, gait: 'walk', turnTo: null });
  });

  it('Q turns in place in any mode, then the facing is the other way', () => {
    const s = newWalker(500, 'right');
    stepWalker(s, { ...right, record: true, turn: true }, 0.1, run);
    expect(s).toMatchObject({ x: 500, role: 'turn', turnTo: 'left', moveDir: 0 });
    stepWalker(s, { ...right, record: true }, 0.4, run);
    expect(s).toMatchObject({ facing: 'left', turnTo: null, role: 'record' });
    stepWalker(s, { ...right, record: true }, 0.1, run);
    expect(s).toMatchObject({ role: 'walkRecordBack', facing: 'left' });
    const idle = stepWalker(newWalker(500, 'left'), { ...none, turn: true }, 0.1, { ...cfg, turnSeconds: 0 });
    expect(idle).toMatchObject({ facing: 'right', role: 'idle' });
  });

  it('allocates nothing: the same state object comes back', () => {
    const s = newWalker(500, 'right');
    expect(stepWalker(s, { ...right, run: true }, 0.1, run)).toBe(s);
  });
});

describe('walkerView', () => {
  it('mirrors the sprite when facing away from the sheet', () => {
    const view = newWalkerView();
    expect(walkerView(newWalker(0, 'right'), cfg, view)).toEqual({ role: 'idle', reverse: false, flipX: false, timeScale: 1 });
    expect(walkerView(newWalker(0, 'left'), cfg, view)).toEqual({ role: 'idle', reverse: false, flipX: true, timeScale: 1 });
    expect(walkerView(newWalker(0, 'left'), { ...cfg, sheetFacing: 'left' }, view).flipX).toBe(false);
  });

  it('plays the turn forwards away from the sheet facing and in reverse back to it, unmirrored', () => {
    const view = newWalkerView();
    const away = stepWalker(newWalker(500, 'right'), left, 0.1, cfg);
    expect(walkerView(away, cfg, view)).toEqual({ role: 'turn', reverse: false, flipX: false, timeScale: 1 });
    const back = stepWalker(newWalker(500, 'left'), right, 0.1, cfg);
    expect(walkerView(back, cfg, view)).toEqual({ role: 'turn', reverse: true, flipX: false, timeScale: 1 });
  });

  it('mirrors walk-record-back from the way its frames face, and speeds the walk up while running', () => {
    const run: WalkerConfig = { ...cfg, runSpeed: 200, backFacing: 'left' };
    const view = newWalkerView();
    const facingLeft = stepWalker(newWalker(500, 'left'), { ...right, record: true }, 0.1, run);
    expect(walkerView(facingLeft, run, view)).toMatchObject({ role: 'walkRecordBack', flipX: false });
    const facingRight = stepWalker(newWalker(500, 'right'), { ...left, record: true }, 0.1, run);
    expect(walkerView(facingRight, run, view)).toMatchObject({ role: 'walkRecordBack', flipX: true });
    expect(walkerView(stepWalker(newWalker(500, 'right'), { ...right, run: true }, 0.1, run), run, view).timeScale).toBe(2);
  });

  it('writes into the object it is given', () => {
    const view = newWalkerView();
    expect(walkerView(newWalker(0, 'left'), cfg, view)).toBe(view);
  });
});

describe('opposite', () => {
  it('swaps left and right', () => {
    expect(opposite('left')).toBe('right');
    expect(opposite('right')).toBe('left');
  });
});
