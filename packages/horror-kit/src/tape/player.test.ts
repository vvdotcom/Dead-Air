import { describe, expect, it } from 'vitest';
import { entity, film, millObjects, tapeCfg, tapeData } from '../__fixtures__/tape.ts';
import { clueSteps, parseTool } from './clues.ts';
import { newDeck } from './deck.ts';
import { burn, trim } from './edit.ts';
import { frameAt, openPlayer, usePlayer, type Player, type PlayerAction, type PlayerEnv } from './player.ts';
import type { SceneObject, TapeDeck } from './types.ts';

const env: PlayerEnv = { cfg: tapeCfg, steps: clueSteps(tapeData.puzzle) };
const note: SceneObject = { id: 'note-1', of: 'note', entity: false, bounds: [500, 300, 20, 10], live: null, tape: { text: 'GET OUT' } };
const radio = { id: 'radio_hiss', source: 'radio' };

/**
 * 0–99 the crate (and the shade), 100 the stairs (one sample), 101–200 the wheel with the radio playing,
 * 201–300 the note.
 */
function reel(): { deck: TapeDeck; player: Player } {
  const deck = newDeck();
  const clip = film(deck, [
    { seconds: 10, viewfinder: [90, 90, 60, 60], objects: [...millObjects, entity('shade-1', 'shade', [120, 110, 10, 20])] },
    { seconds: 0.1, viewfinder: [195, 95, 120, 30] },
    { seconds: 10, viewfinder: [360, 160, 80, 80], audio: [radio] },
    { seconds: 10, viewfinder: [490, 290, 40, 30], objects: [note] },
  ]);
  const player = openPlayer(deck, clip.id);
  if (typeof player === 'string') throw new Error(player);
  return { deck, player };
}

function act(deck: TapeDeck, player: Player, ...actions: PlayerAction[]): string[] {
  const found: string[] = [];
  for (const a of actions) {
    const r = usePlayer(deck, player, a, env);
    expect(r.reason).toBeNull();
    found.push(...r.events.map((e) => (e.type === 'clueFound' ? `${e.stepId}@${e.sample}` : e.type)));
  }
  return found;
}

describe('clue tools', () => {
  it('parses tool tokens', () => {
    expect(parseTool('reverse+audio')).toEqual(['reverse', 'audio']);
    expect(parseTool('slow-1/4')).toEqual(['slow-1/4']);
    expect(parseTool('pause+squint')).toBeNull();
  });

  it('lists the steps that have clues', () => {
    expect(env.steps.map((s) => [s.stepId, s.source, s.tools])).toEqual([
      ['mill-1', 'crate', ['pause']],
      ['mill-2', 'note', ['slow-1/4']],
      ['mill-3', 'radio', ['reverse', 'audio']],
      ['mill-4', 'stairs', ['frame-step']],
      ['mill-5', 'radio', ['audio']],
    ]);
    expect(() => clueSteps({ chains: [{ id: 'c', steps: [{ id: 's', title: 't', clue: { type: 'slow', source: 'x', tool: 'blink' }, solve: 'a', unlocks: 'b' }] }] })).toThrow(RangeError);
  });
});

describe('playback (Req 4.1)', () => {
  it('advances 10 samples per game second at 1×, 5 at ½, 2.5 at ¼, and backwards in reverse', () => {
    const { deck, player } = reel();
    act(deck, player, { type: 'play' }, { type: 'advance', seconds: 1 });
    expect(player.pos).toBe(10);
    act(deck, player, { type: 'slow', speed: 0.5 }, { type: 'advance', seconds: 1 });
    expect(player.pos).toBe(15);
    act(deck, player, { type: 'slow', speed: 0.25 }, { type: 'advance', seconds: 1 });
    expect(player.pos).toBe(17.5);
    act(deck, player, { type: 'reverse' }, { type: 'advance', seconds: 1 });
    expect(player.pos).toBe(7.5);
  });

  it('stops at either end', () => {
    const { deck, player } = reel();
    act(deck, player, { type: 'play' }, { type: 'advance', seconds: 1000 });
    expect(player).toMatchObject({ pos: 300, playing: false });
    act(deck, player, { type: 'reverse' }, { type: 'advance', seconds: 1000 });
    expect(player).toMatchObject({ pos: 0, playing: false });
  });

  it('does not move while paused', () => {
    const { deck, player } = reel();
    act(deck, player, { type: 'advance', seconds: 5 });
    expect(player.pos).toBe(0);
  });

  it('frame-steps one sample and pauses', () => {
    const { deck, player } = reel();
    act(deck, player, { type: 'play' }, { type: 'step', by: 1 }, { type: 'step', by: 1 }, { type: 'step', by: -1 });
    expect(player).toMatchObject({ pos: 1, playing: false, stepped: true });
    act(deck, player, { type: 'step', by: -1 }, { type: 'step', by: -1 });
    expect(player.pos).toBe(0);
  });

  it('shows the frame: stamp, objects, audio; no picture in audio-only mode; 2× zoom', () => {
    const { deck, player } = reel();
    act(deck, player, { type: 'seek', pos: 150 });
    expect(frameAt(deck, player)).toMatchObject({ pos: 150, raw: 150, stamp: 'DEC.31 1990 / 11:00 PM', audio: [radio] });
    expect(frameAt(deck, player)?.seen.map((s) => s.of)).toEqual(['wheel']);
    act(deck, player, { type: 'audioOnly', on: true }, { type: 'zoom', factor: 2, centre: [0.25, 3] });
    expect(frameAt(deck, player)).toMatchObject({ seen: [], audio: [radio], zoom: 2, zoomCentre: [0.25, 1] });
  });

  it('plays the edited view: hidden entities and cuts are skipped', () => {
    const { deck, player } = reel();
    trim(deck, player.clipId, { hide: ['shade'] });
    trim(deck, player.clipId, { cut: [0, 50] });
    expect(frameAt(deck, player)).toMatchObject({ pos: 0, raw: 50 });
    expect(frameAt(deck, player)?.seen.map((s) => s.of)).toEqual(['crate']);
  });

  it('refuses unknown, burned and fully cut clips', () => {
    const { deck, player } = reel();
    expect(openPlayer(deck, 'tape-99')).toBe('no tape clip "tape-99"');
    trim(deck, player.clipId, { cut: [0, 301] });
    expect(usePlayer(deck, player, { type: 'play' }, env).reason).toBe(`${player.clipId} is cut to nothing`);
    expect(frameAt(deck, player)).toBeNull();
    burn(deck, player.clipId);
    expect(usePlayer(deck, player, { type: 'play' }, env).reason).toBe(`no tape clip "${player.clipId}"`);
  });
});

describe('clue detection (Req 4.2)', () => {
  it('finds nothing by just playing through', () => {
    const { deck, player } = reel();
    expect(act(deck, player, { type: 'play' }, { type: 'advance', seconds: 15 })).toEqual([]);
    expect(deck.found).toEqual([]);
  });

  it('pause on the object: found once, marked at the sample', () => {
    const { deck, player } = reel();
    expect(act(deck, player, { type: 'seek', pos: 50 }, { type: 'pause' }, { type: 'pause' })).toEqual(['mill-1@50']);
    expect(deck.found).toEqual(['mill-1']);
    expect(deck.marks).toEqual([{ clipId: player.clipId, stepId: 'mill-1', sample: 50 }]);
  });

  it('frame-step needs a step onto the frame, not a pause', () => {
    const { deck, player } = reel();
    expect(act(deck, player, { type: 'seek', pos: 100 }, { type: 'pause' })).toEqual([]);
    // Seeking to 99 leaves the player paused on the crate, which is the pause clue.
    expect(act(deck, player, { type: 'seek', pos: 99 }, { type: 'step', by: 1 })).toEqual(['mill-1@99', 'mill-4@100']);
  });

  it('slow ¼ finds the note while advancing past it, ½ does not', () => {
    const { deck, player } = reel();
    expect(act(deck, player, { type: 'seek', pos: 180 }, { type: 'slow', speed: 0.5 }, { type: 'advance', seconds: 10 })).toEqual([]);
    expect(act(deck, player, { type: 'seek', pos: 180 }, { type: 'slow', speed: 0.25 }, { type: 'advance', seconds: 20 })).toEqual(['mill-2@201']);
  });

  it('reverse with the audio finds the radio; forward does not', () => {
    const { deck, player } = reel();
    expect(act(deck, player, { type: 'seek', pos: 250 }, { type: 'play' }, { type: 'advance', seconds: 1 })).toEqual([]);
    expect(act(deck, player, { type: 'seek', pos: 260 }, { type: 'reverse' }, { type: 'advance', seconds: 10 })).toEqual(['mill-3@200']);
  });

  it('audio-only clues need audio-only mode', () => {
    const { deck, player } = reel();
    expect(act(deck, player, { type: 'seek', pos: 150 }, { type: 'pause' })).toEqual([]);
    expect(act(deck, player, { type: 'audioOnly', on: true })).toEqual(['mill-5@150']);
  });

  it('audio-only hides the picture, so seen clues are not met', () => {
    const { deck, player } = reel();
    expect(act(deck, player, { type: 'audioOnly', on: true }, { type: 'seek', pos: 50 }, { type: 'pause' })).toEqual([]);
  });

  it('does not find a clue in hidden or cut footage', () => {
    const { deck, player } = reel();
    trim(deck, player.clipId, { hide: ['crate'] });
    expect(act(deck, player, { type: 'seek', pos: 50 }, { type: 'pause' })).toEqual([]);
    const other = reel();
    trim(other.deck, other.player.clipId, { cut: [0, 100] });
    // Position 0 is now raw sample 100 (the stairs): the crate is gone from the edit.
    expect(act(other.deck, other.player, { type: 'seek', pos: 0 }, { type: 'pause' })).toEqual([]);
    expect(frameAt(other.deck, other.player)?.raw).toBe(100);
  });

  it('catches a one-sample clue while advancing fast', () => {
    const deck = newDeck();
    const clip = film(deck, [
      { seconds: 5, viewfinder: [360, 160, 80, 80] },
      { seconds: 0.1, viewfinder: [490, 290, 40, 30], objects: [note] },
      { seconds: 5, viewfinder: [360, 160, 80, 80] },
    ]);
    const player = openPlayer(deck, clip.id) as Player;
    expect(act(deck, player, { type: 'slow', speed: 0.25 }, { type: 'advance', seconds: 100 })).toEqual(['mill-2@50']);
  });
});
