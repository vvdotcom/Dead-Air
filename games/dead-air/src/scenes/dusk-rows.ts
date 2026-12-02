// The Dusk scene's rows (spec van-hq D4): what each tab lists, from the kit and the data, as text. Pure, so the hook and
// the drawing say the same thing.
import { entityById, installedUpgrades, openCalls, previewRoad, roadSeer, stepsForMinutes, type KitData, type RngAlgorithm, type RunState } from 'horror-kit';
import gameData from '../../data/game.json';
import { playableArea } from '../data/area-data.ts';
import { dollars, fill } from './sale-draw.ts';

const L = gameData.duskView.labels;
export type DuskTab = 'calls' | 'parking' | 'shop' | 'upgrades' | 'gear' | 'tapes' | 'drive';

export interface DuskRow {
  id: string;
  text: string;
  /** Can't be picked (an area with no rooms, an installed upgrade). */
  dim: boolean;
}

/** What the player has picked at dusk (kept by the scene: `pickCall` starts the drive in the kit, D2). */
export interface DuskPicks {
  call: string | null;
  spot: string;
}

const upper = (s: string): string => s.toUpperCase();
const areaName = (data: KitData, id: string | null): string => upper(data.area.areas.find((a) => a.id === id)?.name ?? '-');

/** The first open call the Area scene can play, else the first open call (an empty call), or null. */
export function firstPlayableCall(state: RunState, data: KitData): string | null {
  const calls = openCalls(state, data);
  return (calls.find((a) => playableArea(data, a.id)) ?? calls[0])?.id ?? null;
}

function who(data: KitData, visits: string | null | undefined): string {
  if (!visits) return L.nobody;
  return upper(entityById(data, visits)?.name ?? (L.visitWords as Record<string, string>)[visits] ?? visits);
}

/**
 * What a rider who knows the road (Della) says of tonight's drive: the road events the drive will draw, read from the
 * kit's own preview (the same draw, nothing spent). Null when nobody along knows the road.
 */
export function foreseeRow(state: RunState, data: KitData, rng: RngAlgorithm): DuskRow | null {
  const seer = roadSeer(state, data);
  if (!seer) return null;
  const events = previewRoad(state, data, rng).map((e) => upper(e.title));
  const text = events.length === 0 ? fill(L.quietRoad, { name: upper(seer.name) }) : fill(L.foresee, { name: upper(seer.name), events: events.join(', ') });
  return { id: 'foresee', dim: true, text };
}

export function duskRows(tab: DuskTab, state: RunState, data: KitData, picks: DuskPicks, rng?: RngAlgorithm): DuskRow[] {
  const mark = (on: boolean): string => (on ? L.picked : '');
  switch (tab) {
    case 'calls':
      return openCalls(state, data).map((a) => {
        const code = a.call?.code ?? '';
        const meaning = (data.scanner.codes as Record<string, string>)[code] ?? '';
        const ok = playableArea(data, a.id);
        return { id: a.id, dim: !ok, text: `${mark(picks.call === a.id)}${code}  ${upper(meaning)} - ${upper(a.call?.text ?? '')}${ok ? '' : `  (${L.notYet})`}` };
      });
    case 'parking': {
      const area = data.area.areas.find((a) => a.id === picks.call);
      const rate = data.game.clock.gameSecondsPerRealSecond;
      return (area?.parking ?? []).map((p) => ({
        id: p.id,
        dim: false,
        text: `${mark(picks.spot === p.id)}${(L.spots as Record<string, string>)[p.id] ?? upper(p.id)}   ${fill(L.walk, { s: p.walkSeconds, min: Math.round((p.walkSeconds * rate) / 6) / 10 })}   ${fill(L.visits, { who: who(data, p.vanVisits) })}`,
      }));
    }
    case 'shop':
      return Object.entries(data.economy.shop).map(([key, price]) => ({ id: key, dim: false, text: `${(L.shop as Record<string, string>)[key] ?? upper(key)}   ${dollars(Math.round(Number(price) * 100))}` }));
    case 'upgrades': {
      const have = new Set(installedUpgrades(state, data).map((u) => u.id));
      return data.upgrades.upgrades.map((u) => ({ id: u.id, dim: have.has(u.id), text: `${upper(u.name)}   ${dollars(u.price * 100)}   ${upper(u.slot)}${have.has(u.id) ? `   ${L.installed}` : ''}` }));
    }
    case 'gear':
      return [{ id: 'gear', dim: false, text: L.gear }];
    case 'tapes':
      return [{ id: 'tapes', dim: false, text: L.tapes }];
    case 'drive': {
      const area = data.area.areas.find((a) => a.id === picks.call);
      if (!area?.drive) return [{ id: 'drive', dim: true, text: L.noCall }];
      const gal = Math.round(area.drive.miles * data.game.meters.gas.drivePerMile * 100) / 100;
      const steps = stepsForMinutes(data.game, area.drive.minutes);
      const row = { id: 'drive', dim: steps === null, text: fill(L.drive, { area: areaName(data, area.id), spot: (L.spots as Record<string, string>)[picks.spot] ?? upper(picks.spot), min: area.drive.minutes, mi: area.drive.miles, gal }) };
      const seen = rng ? foreseeRow(state, data, rng) : null;
      return seen ? [row, seen] : [row];
    }
  }
}

/** The two readout strips above the gauges. */
export function duskReadout(state: RunState, data: KitData): [string, string] {
  const g = data.game;
  return [
    fill(L.night, { night: state.night, nights: g.nights, cash: dollars(state.meters.cash) }),
    fill(L.tank, { gas: Math.round(state.meters.gas * 10) / 10, tank: g.van?.tankGallons ?? '?', rent: dollars(g.rent.amount * 100), due: g.rent.dueAtDawnOfNight }),
  ];
}

export { areaName };
