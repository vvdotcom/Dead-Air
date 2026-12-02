// The road event card of the Drive scene (spec highway Req 2, D3): the event's art at 1:1, a paper strip with its title
// and text, then each option with its key and the real odds from the kit (`describeOption`), or the reason it is
// closed; after the pick, the roll, success or failure, and what it did (`outcomeText`). A rider who knows the road
// (Della, the human, 11 Nov 2026) says under the options what the picked one leads to, both ways.
import type Phaser from 'phaser';
import { describeOption, outcomeText, roadSeer, type KitData, type RoadEvent, type RunState } from 'horror-kit';
import gameData from '../../data/game.json';
import { brackets, fill, wrap, type TextPool } from './sale-draw.ts';

const view = gameData.driveView;
const L = view.labels;
type Rect = [number, number, number, number];

export interface CardResult {
  index: number;
  r: number;
  odds: number;
  success: boolean;
}

/** The options as the card shows them. */
export function cardOptions(event: RoadEvent, state: RunState, data: KitData): { label: string; odds: number; met: boolean; reason: string | null }[] {
  return event.options.map((_, i) => {
    const v = describeOption(event, i, state, data);
    return { label: v?.label ?? '', odds: v?.odds ?? 0, met: v?.requirement.met ?? false, reason: v?.requirement.reason ?? null };
  });
}

/** What the result line says it did, in the card's words (`driveView.labels.effects`; else the kit's `outcomeText`). */
export function resultText(event: RoadEvent, res: CardResult): string {
  const option = event.options[res.index];
  const out = res.success ? option?.success : option?.fail;
  if (out === undefined) return L.nothing;
  if (typeof out === 'string') return out === 'stranded' ? L.stranded : out.startsWith('standoff:') ? L.standoff : outcomeText(out);
  const words = L.effects as Record<string, string>;
  const parts = Object.entries(out).map(([k, v]) => {
    const value = typeof v === 'number' ? `${v > 0 ? '+' : ''}${v}` : String(v);
    return words[k] ? fill(words[k], { v: value }) : outcomeText({ [k]: v } as typeof out);
  });
  return parts.length === 0 ? L.nothing : parts.join(', ');
}

/**
 * A rider who knows the road (Della) says what the picked option leads to, both ways, before you pick it
 * (`driveView.labels.foresee`); null when nobody along knows it.
 */
export function foresight(event: RoadEvent, index: number, state: RunState, data: KitData): string | null {
  const seer = roadSeer(state, data);
  if (!seer || !event.options[index]) return null;
  const at = (success: boolean): string => resultText(event, { index, r: 0, odds: 0, success });
  // A sure thing (100%) can't go wrong, a hopeless one (0%) can't work: she names the one way it goes.
  const odds = event.options[index]?.odds ?? 0;
  if (odds >= 100 || odds <= 0) return fill(L.foreseeSure, { name: seer.name, what: at(odds >= 100) }).toUpperCase();
  return fill(L.foresee, { name: seer.name, good: at(true), bad: at(false) }).toUpperCase();
}

/** Draws the card; returns the option rects (for clicks) in option order. */
export function drawCard(
  g: Phaser.GameObjects.Graphics,
  t: TextPool,
  event: RoadEvent,
  state: RunState,
  data: KitData,
  res: CardResult | null,
  pick: number,
  c: (key: string) => number,
): Rect[] {
  const C = view.card;
  const [px, py, pw, ph] = C.paper as Rect;
  g.fillStyle(c('paper'), 1).fillRect(px, py, pw, ph);
  t.text('text', 2, c('ink'), px + 8, py + 6, event.title, 'left', c('paper'));
  wrap(event.text.toUpperCase(), C.wrap).slice(0, 3).forEach((line, i) => t.text('label', 2, c('ink'), px + 8, py + 28 + i * 14, line, 'left', c('paper')));
  const [ox, oy] = C.options as [number, number];
  const rects: Rect[] = [];
  if (res) {
    const text = fill(L.rolled, { r: res.r, odds: res.odds, result: res.success ? L.success : L.fail });
    const w = t.text('label', 2, res.success ? c('ink') : c('bad'), ox + 6, oy + 6, text, 'left', c('option'));
    g.fillStyle(c('option'), 1).fillRect(ox, oy, Math.max(pw, w + 12), 22);
    const did = fill(L.did, { what: resultText(event, res).toUpperCase() });
    wrap(did, C.wrap).slice(0, 3).forEach((line, i) => t.text('label', 2, c('dashText'), ox + 6, oy + C.step + 6 + i * 16, line));
    t.text('text', 2, c('dashText'), ox + 6, oy + C.step * 3 + 8, L.on);
    return rects;
  }
  cardOptions(event, state, data).forEach((o, i) => {
    const y = oy + i * C.step;
    const text = o.met ? fill(L.option, { key: i + 1, label: o.label, odds: o.odds }) : fill(L.locked, { key: i + 1, label: o.label, reason: o.reason ?? '' });
    const tape = o.met ? c('option') : c('optionDim');
    const w = t.text('label', 2, o.met ? c('ink') : c('inkDim'), ox + 6, y + 6, text.toUpperCase().slice(0, 58), 'left', tape);
    const rect: Rect = [ox, y, Math.max(pw, w + 12), 22];
    g.fillStyle(tape, 1).fillRect(...rect);
    if (i === pick) brackets(g, [rect[0] - 3, rect[1] - 3, rect[2] + 6, rect[3] + 6], C.arm, c('bracket'));
    rects.push(rect);
  });
  const says = foresight(event, pick, state, data);
  if (says !== null) {
    const y = oy + event.options.length * C.step + 4;
    wrap(says, C.wrap).slice(0, 2).forEach((line, i) => t.text('label', 2, c('foresee'), ox + 6, y + i * 16, line));
  }
  return rects;
}
