// Clues: puzzle steps found only in playback, with the right tools on the right frame (Req 4.2, 4.3, design D9).
import type { ClueType, PuzzleFile } from '../data/types.ts';
import type { AudioCue, SeenObject } from './types.ts';

export type ToolToken = 'play' | 'pause' | 'frame-step' | 'slow-1/2' | 'slow-1/4' | 'reverse' | 'audio' | 'zoom';

export const TOOL_TOKENS: readonly ToolToken[] = ['play', 'pause', 'frame-step', 'slow-1/2', 'slow-1/4', 'reverse', 'audio', 'zoom'];

export interface ClueStep {
  stepId: string;
  chainId: string;
  type: ClueType;
  source: string;
  tools: ToolToken[];
}

/** The player settings a clue checks. */
export interface PlayerTools {
  playing: boolean;
  direction: 1 | -1;
  speed: 1 | 0.5 | 0.25;
  audioOnly: boolean;
  zoom: 1 | 2;
  stepped: boolean;
}

/** `reverse+audio` -> ['reverse', 'audio']; null when a token is unknown. */
export function parseTool(tool: string): ToolToken[] | null {
  const tokens = tool.split('+');
  return tokens.every((t): t is ToolToken => (TOOL_TOKENS as readonly string[]).includes(t)) ? tokens : null;
}

/** Every step with a clue, in data order. A clue whose tool doesn't parse is an error (the schema forbids it). */
export function clueSteps(puzzle: PuzzleFile): ClueStep[] {
  const out: ClueStep[] = [];
  for (const chain of puzzle.chains) {
    for (const step of chain.steps) {
      if (!step.clue) continue;
      const tools = parseTool(step.clue.tool);
      if (!tools) throw new RangeError(`step ${step.id}: unknown clue tool "${step.clue.tool}"`);
      out.push({ stepId: step.id, chainId: chain.id, type: step.clue.type, source: step.clue.source, tools });
    }
  }
  return out;
}

function tokenMet(token: ToolToken, p: PlayerTools): boolean {
  switch (token) {
    case 'play':
      return p.playing && p.speed === 1 && p.direction === 1;
    case 'pause':
      return !p.playing;
    case 'frame-step':
      return !p.playing && p.stepped;
    case 'slow-1/2':
      return p.playing && p.speed === 0.5;
    case 'slow-1/4':
      return p.playing && p.speed === 0.25;
    case 'reverse':
      return p.playing && p.direction === -1;
    case 'zoom':
      return p.zoom === 2;
    case 'audio':
      return true;
  }
}

/**
 * The clue is met on a frame when every tool is in use and its source is seen in the picture (picture on), or heard
 * when the tools include `audio`. An `audio-only` clue also needs audio-only mode (design D9).
 */
export function clueMet(step: ClueStep, p: PlayerTools, seen: readonly SeenObject[], audio: readonly AudioCue[]): boolean {
  if (step.type === 'audio-only' && !p.audioOnly) return false;
  if (!step.tools.every((t) => tokenMet(t, p))) return false;
  if (step.tools.includes('audio')) return audio.some((a) => a.source === step.source);
  return !p.audioOnly && seen.some((s) => s.of === step.source);
}
