// Playback tools for closed clips: play, pause, frame-step, reverse, slow, audio-only, zoom (Req 4.1), and clue
// detection while they are used (Req 4.2). Playback is the only path that can find a clue (Req 4.3).
import type { TapeConfig } from './config.ts';
import { clueMet, type ClueStep, type PlayerTools } from './clues.ts';
import { clipById, spanIndexAt, stampAt } from './deck.ts';
import { editsOf, hiddenOf, rawIndex, timeline, visibleSeen, type Timeline } from './edit.ts';
import type { AudioCue, SeenObject, Span, TapeClip, TapeDeck, TapeEvent } from './types.ts';

export interface Player extends PlayerTools {
  clipId: string;
  /** Position on the edited timeline, in samples (fractional while playing slow). */
  pos: number;
  /** 0–1 in frame coordinates; the edit bay draws the zoom around it (design D10). */
  zoomCentre: readonly [number, number];
}

export type PlayerAction =
  | { type: 'play' }
  | { type: 'pause' }
  | { type: 'reverse' }
  | { type: 'slow'; speed: 0.5 | 0.25 }
  | { type: 'step'; by: 1 | -1 }
  | { type: 'audioOnly'; on: boolean }
  | { type: 'zoom'; factor: 1 | 2; centre?: readonly [number, number] }
  | { type: 'seek'; pos: number }
  | { type: 'advance'; seconds: number };

export interface PlayerEnv {
  cfg: TapeConfig;
  steps: readonly ClueStep[];
}

export interface Frame {
  pos: number;
  raw: number;
  stamp: string;
  seen: SeenObject[];
  audio: AudioCue[];
  zoom: 1 | 2;
  zoomCentre: readonly [number, number];
}

export function openPlayer(deck: TapeDeck, clipId: string): Player | string {
  if (!clipById(deck, clipId)) return `no tape clip "${clipId}"`;
  return { clipId, pos: 0, playing: false, direction: 1, speed: 1, audioOnly: false, zoom: 1, zoomCentre: [0.5, 0.5], stepped: false };
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** The frame under the playhead: hidden entities removed, no picture in audio-only mode. */
export function frameAt(deck: TapeDeck, player: Player): Frame | null {
  const clip = clipById(deck, player.clipId);
  if (!clip) return null;
  const edits = editsOf(deck, clip.id);
  const raw = rawIndex(timeline(clip, edits), Math.floor(player.pos));
  const span = clip.spans[spanIndexAt(clip.spans, raw)];
  if (raw < 0 || !span) return null;
  return {
    pos: Math.floor(player.pos),
    raw,
    stamp: stampAt(clip.stamps, raw),
    seen: player.audioOnly ? [] : visibleSeen(span, hiddenOf(edits)),
    audio: [...span.audio],
    zoom: player.zoom,
    zoomCentre: player.zoomCentre,
  };
}

/** Raw pieces `[a, b)` of the edited positions lo..hi (inclusive), in travel order. */
function pieces(tl: Timeline, lo: number, hi: number, direction: 1 | -1): [number, number][] {
  const out: [number, number][] = [];
  let before = 0;
  for (const [a, b] of tl.ranges) {
    const len = b - a;
    const s = Math.max(lo, before);
    const e = Math.min(hi + 1, before + len);
    if (s < e) out.push([a + s - before, a + e - before]);
    before += len;
  }
  return direction === 1 ? out : out.reverse();
}

function detect(deck: TapeDeck, clip: TapeClip, player: Player, env: PlayerEnv, lo: number, hi: number, events: TapeEvent[]): void {
  const open = env.steps.filter((s) => !deck.found.includes(s.stepId));
  if (open.length === 0) return;
  const edits = editsOf(deck, clip.id);
  const hidden = hiddenOf(edits);
  const dir = player.playing ? player.direction : 1;
  for (const [a, b] of pieces(timeline(clip, edits), lo, hi, dir)) {
    const spans: Span[] = [];
    for (let i = spanIndexAt(clip.spans, a); i >= 0 && i < clip.spans.length; i++) {
      const span = clip.spans[i] as Span;
      if (span.from >= b) break;
      spans.push(span);
    }
    if (dir === -1) spans.reverse();
    for (const span of spans) {
      const seen = player.audioOnly ? [] : visibleSeen(span, hidden);
      for (const step of open) {
        if (deck.found.includes(step.stepId) || !clueMet(step, player, seen, span.audio)) continue;
        const sample = dir === 1 ? Math.max(a, span.from) : Math.min(b, span.from + span.count) - 1;
        deck.found.push(step.stepId);
        deck.marks.push({ clipId: clip.id, stepId: step.stepId, sample });
        events.push({ type: 'clueFound', stepId: step.stepId, clipId: clip.id, sample });
      }
    }
  }
}

/** Applies one playback action and reports the clues it found. */
export function usePlayer(deck: TapeDeck, player: Player, action: PlayerAction, env: PlayerEnv): { reason: string | null; events: TapeEvent[] } {
  const events: TapeEvent[] = [];
  const clip = clipById(deck, player.clipId);
  if (!clip) return { reason: `no tape clip "${player.clipId}"`, events };
  const length = timeline(clip, editsOf(deck, clip.id)).length;
  if (length === 0) return { reason: `${clip.id} is cut to nothing`, events };
  const last = length - 1;
  player.pos = clamp(player.pos, 0, last);
  const here = (): void => detect(deck, clip, player, env, Math.floor(player.pos), Math.floor(player.pos), events);

  switch (action.type) {
    case 'play':
      Object.assign(player, { playing: true, direction: 1, speed: 1, stepped: false });
      break;
    case 'reverse':
      Object.assign(player, { playing: true, direction: -1, speed: 1, stepped: false });
      break;
    case 'slow':
      Object.assign(player, { playing: true, speed: action.speed, stepped: false });
      break;
    case 'pause':
      Object.assign(player, { playing: false, stepped: false });
      break;
    case 'step':
      player.playing = false;
      player.stepped = true;
      player.pos = clamp(Math.floor(player.pos) + action.by, 0, last);
      break;
    case 'audioOnly':
      player.audioOnly = action.on;
      break;
    case 'zoom':
      player.zoom = action.factor;
      if (action.centre) player.zoomCentre = [clamp(action.centre[0], 0, 1), clamp(action.centre[1], 0, 1)];
      break;
    case 'seek':
      player.pos = clamp(Math.floor(action.pos), 0, last);
      player.stepped = false;
      break;
    case 'advance': {
      if (!player.playing || !(action.seconds > 0)) return { reason: null, events };
      const from = Math.floor(player.pos);
      const to = clamp(player.pos + action.seconds * env.cfg.samplesPerSecond * player.speed * player.direction, 0, last);
      player.pos = to;
      detect(deck, clip, player, env, Math.min(from, Math.floor(to)), Math.max(from, Math.floor(to)), events);
      if ((player.direction === 1 && to >= last) || (player.direction === -1 && to <= 0)) {
        player.playing = false;
        here();
      }
      return { reason: null, events };
    }
  }
  here();
  return { reason: null, events };
}
