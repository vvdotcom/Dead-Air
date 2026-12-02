// The Standoff screen's data (spec standoff, design 6): `game.json` `standoff` (words and layout, typed here), and the
// standoff scene of an entity (its sheet and per-round sound from entities.json).
import type { KitData, StandoffScene, StandoffWords } from 'horror-kit';
import gameData from '../../data/game.json';

type P = readonly [number, number];
type R = readonly [number, number, number, number];

export interface StandoffLayout {
  fonts: { small: 'label' | 'text'; big: 'label' | 'text'; scale: number; intentScale: number };
  colours: Record<'background' | 'panel' | 'box' | 'intentBox' | 'card' | 'divider' | 'line' | 'dim' | 'empty' | 'danger' | 'dangerText', string>;
  picture: { rect: R; brackets: { rect: R; arm: number; thickness: number }; rec: { dot: P; dotRadius: number; text: P }; exposure: P };
  panel: {
    rect: R;
    divider: number;
    left: number;
    right: number;
    title: number;
    name: number;
    where: number;
    wants: { box: R; label: P; text: P; width: number; lineSpacing: number };
    hold: { y: number; cells: number; cell: P; step: number };
    reach: { y: number; boxes: number; box: P; step: number; hint: number };
    intent: { box: R; header: number; name: P; line: P; effect: P; nameGap: number; then: P };
    log: { label: number; first: number; step: number; lines: number };
    meters: { rows: P; labels: P; bars: P; cells: P; cell: P; step: number };
  };
  cards: {
    row: R;
    header: number;
    perRound: number;
    slots: { at: P; size: number; step: number };
    first: P;
    size: P;
    step: number;
    tab: P;
    label: number;
    cost: number;
    rule: number;
    effect: number;
    effectStep: number;
    state: number;
    pad: number;
  };
  outcome: { box: R; at: P; back: P };
}

export const standoffLayout = gameData.standoff as unknown as StandoffLayout;

export const standoffWords = gameData.standoff.labels as unknown as StandoffWords;

/** The entity's standoff scene for where it opened (`standoffScenes[where]`, else `standoffScene`), or null. */
export function standoffSceneOf(data: KitData, entityId: string, where: string): StandoffScene | null {
  const e = data.entity.entities.find((x) => x.id === entityId);
  return e?.standoffScenes?.[where] ?? e?.standoffScene ?? null;
}
