// The Drive scene's stops (spec night-loop): the gas station's pump display at the start of a drive (the pump works at
// night; `van.gasStation`), and the empty call (an area this build can't play yet: a quiet night back at the van).
import type Phaser from 'phaser';
import type { KitData, RunState } from 'horror-kit';
import gameData from '../../data/game.json';
import { dollars, fill, type TextPool } from './sale-draw.ts';

const S = gameData.driveView.station;
const L = gameData.driveView.labels;
type Rect = [number, number, number, number];

/** What the pending gallons cost at the shop price. */
export function pumpCost(data: KitData, gallons: number): number {
  const key = data.game.van.gasStation?.shop ?? '';
  return Math.round((data.economy.shop[key] ?? 0) * 100 * gallons);
}

/** The pump display: the price, the tank, the gallons pumped so far and their cost; the status line under it. */
export function drawStation(g: Phaser.GameObjects.Graphics, t: TextPool, s: RunState, data: KitData, pending: number, status: string, c: (k: string) => number): void {
  const [x, y, w, h] = S.pump as Rect;
  g.fillStyle(c('pump'), 1).fillRect(x, y, w, h);
  g.fillStyle(c('pumpRule'), 1).fillRect(x, y, w, 2).fillRect(x, y + h - 2, w, 2);
  const key = data.game.van.gasStation?.shop ?? '';
  const price = dollars(Math.round((data.economy.shop[key] ?? 0) * 100));
  const tank = data.game.van.tankGallons;
  t.text('text', 2, c('pumpText'), x + 12, y + 12, fill(L.station, { price, gas: Math.round(s.meters.gas * 10) / 10, tank }), 'left', c('pump'));
  t.text('text', 2, c('pumpText'), x + 12, y + 40, fill(L.pumped, { n: pending, cost: dollars(pumpCost(data, pending)) }), 'left', c('pump'));
  t.text('label', 2, c('dashText'), x + 12, y + 70, L.stationKeys, 'left', c('pump'));
  if (status) t.text('label', 2, c('bad'), x, y + h + 10, status.toUpperCase().slice(0, 80));
}

/** The empty call: nothing to play here yet; Enter goes back to the van and ends the night. */
export function drawEmpty(g: Phaser.GameObjects.Graphics, t: TextPool, c: (k: string) => number): void {
  const [x, y, w, h] = gameData.driveView.card.paper as Rect;
  g.fillStyle(c('paper'), 1).fillRect(x, y - 120, w, h + 120);
  L.empty.forEach((line, i) => t.text('label', 2, c('ink'), x + 10, y - 108 + i * 22, line, 'left', c('paper')));
}
