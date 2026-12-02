// The Sale scene's dawn card and ending (spec slice-check D4, Req 3): the motel TV shows the night's report from the kit
// (`dawnReport`); a local sale adds the 6 a.m. lower-third, a tabloid sale the fax by the phone; after the last night
// the TV shows the ending (`endingById`).
import type Phaser from 'phaser';
import { dawnReport, endingById, type DawnReport, type KitData, type RunState } from 'horror-kit';
import gameData from '../../data/game.json';
import { dollars, fill, staticText, wrap, type TextPool } from './sale-draw.ts';

const view = gameData.saleView;
const L = view.labels;
type Rect = [number, number, number, number];

function dawnShows(buyerId: string): string | undefined {
  return (view.dawnShows as Record<string, string>)[buyerId];
}

/** Which extras the dawn card shows for the night's sales (by buyer, `saleView.dawnShows`). */
export function dawnExtras(r: DawnReport): { lowerThird: boolean; fax: boolean } {
  return { lowerThird: r.sold.some((x) => dawnShows(x.buyerId) === 'lowerThird'), fax: r.sold.some((x) => dawnShows(x.buyerId) === 'fax') };
}

/** Draws the dawn card (phase dawn) or the ending (phase ended) over the motel background. */
export function drawDawn(g: Phaser.GameObjects.Graphics, t: TextPool, s: RunState, data: KitData, c: (key: string) => number, width: number): void {
  const [tx, ty, tw, th] = gameData.dawn.tvScreen as Rect;
  g.fillStyle(c('tv'), 1).fillRect(tx, ty, tw, th);
  const [rx, ry] = view.report.at as [number, number];
  const step = view.report.step;
  const cx = Math.round(width / 2);
  const foot = view.help[1] ?? 0;
  if (s.phase === 'ended') {
    const e = s.ending ? endingById(data, s.ending.id) : undefined;
    t.text('text', 3, c('danger'), rx, ry, e?.title ?? '');
    wrap(e?.text ?? '', view.wrap).forEach((line, i) => t.text('label', 2, c('line'), rx, ry + (i + 2) * step, line));
    t.text('text', 2, c('line'), cx, foot, L.rewind, 'center');
    return;
  }
  const r = dawnReport(s, data);
  if (!r) return;
  t.text('text', 3, c('line'), rx, ry, fill(L.dawn, { night: r.night, nights: r.nights }));
  let line = 2;
  const name = (id: string) => data.economy.buyers.find((b) => b.id === id)?.name ?? id;
  for (const sale of r.sold.slice(0, view.report.maxSold)) {
    t.text('label', 2, c('good'), rx, ry + line++ * step, fill(L.reportSold, { buyer: name(sale.buyerId), price: dollars(sale.cents), static: staticText(sale.staticAdded) }));
  }
  if (r.sold.length === 0) t.text('label', 2, c('dim'), rx, ry + line++ * step, L.reportNone);
  if (r.lost > 0) t.text('label', 2, c('danger'), rx, ry + line++ * step, fill(L.reportLost, { n: r.lost }));
  t.text('label', 2, c('line'), rx, ry + ++line * step, fill(L.reportTotals, { cash: dollars(r.cents), static: Math.round(r.static) }));
  if (r.rentPaid !== null) t.text('label', 2, r.rentPaid ? c('good') : c('danger'), rx, ry + ++line * step, r.rentPaid ? L.rentPaid : L.rentUnpaid);
  const { lowerThird, fax } = dawnExtras(r);
  if (lowerThird) {
    const [lx, ly, lw, lh] = view.lowerThird as Rect;
    g.fillStyle(c('bar'), 1).fillRect(lx, ly, lw, lh);
    g.fillStyle(c('barRule'), 1).fillRect(lx, ly, lw, 2);
    t.text('text', 2, c('barText'), lx + 16, ly + 12, L.lowerThird);
    t.text('label', 2, c('barText'), lx + 16, ly + 36, L.lowerThirdSub);
  }
  if (fax) {
    const [fx, fy, fw, fh] = view.fax as Rect;
    const cents = r.sold.filter((x) => dawnShows(x.buyerId) === 'fax').reduce((a, x) => a + x.cents, 0);
    g.fillStyle(c('paper'), 1).fillRect(fx, fy, fw, fh);
    L.fax.forEach((l, i) => t.text('label', 2, c('ink'), fx + 12, fy + 14 + i * 22, fill(l, { price: dollars(cents) })));
  }
  t.text('text', 2, c('line'), cx, foot, r.last ? L.ending : L.nextNight, 'center');
}
