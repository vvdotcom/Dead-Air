import { describe, expect, it } from 'vitest';
import { fixtureData } from '../__fixtures__/kit-data.ts';
import { areaMapOf } from './area-map.ts';
import { isPose, poseProblem, samePose, type Pose } from './pose.ts';

const data = fixtureData();
const map = areaMapOf(data.area.areas[0]!, data);
const pose = (over: Partial<Pose> = {}): Pose => ({ room: 'yard', x: 100, facing: 'right', gait: 'still', ...over });

describe('isPose', () => {
  it('checks the field types', () => {
    expect(isPose(pose())).toBe(true);
    for (const bad of [null, 3, {}, { ...pose(), x: Number.NaN }, { ...pose(), facing: 'up' }, { ...pose(), gait: 'fly' }, { ...pose(), room: 1 }]) {
      expect(isPose(bad)).toBe(false);
    }
  });
});

describe('poseProblem', () => {
  it('accepts a pose in a walkable room inside its span', () => {
    expect(poseProblem(pose(), map)).toBeNull();
    expect(poseProblem(pose({ room: 'shed', x: 400 }), map)).toBeNull();
  });

  it('refuses unknown or unwalkable rooms, x outside the span, and x in another room of the run', () => {
    expect(poseProblem(pose({ room: 'roof' }), map)).toBe('no room "roof" in old-mill');
    expect(poseProblem(pose({ room: 'vault' }), map)).toBe('room "vault" can\'t be walked yet');
    expect(poseProblem(pose({ x: 5 }), map)).toBe('x 5 is outside the walk span of "yard" (10-600)');
    expect(poseProblem(pose({ x: 400 }), map)).toBe('x 400 is in "shed", not "yard"');
  });
});

describe('samePose', () => {
  it('compares every field', () => {
    expect(samePose(pose(), pose())).toBe(true);
    expect(samePose(pose(), pose({ gait: 'walk' }))).toBe(false);
    expect(samePose(null, null)).toBe(true);
    expect(samePose(pose(), null)).toBe(false);
  });
});
