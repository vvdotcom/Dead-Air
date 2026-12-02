// What a sale screen shows (spec slice-check D3): the bars where the van is, every clip's offer from each buyer, and the
// last night's report at dawn. Read-only views of the run: the prices are the ones `sell()` would pay right now.
import type { KitData, Buyer } from '../data/types.ts';
import type { Clip, Sale } from '../economy/clips.ts';
import { offer } from '../economy/offers.ts';
import { barsAt, canDo, noSignalReason } from '../meters/signal.ts';
import type { RunState } from './state.ts';

export interface BuyerOffer {
  buyerId: string;
  name: string;
  ok: boolean;
  /** Whole cents; 0 when refused. */
  cents: number;
  staticAdded: number;
  /** The refusal text (empty when ok). */
  text: string;
}

export interface SaleOffers {
  bars: number;
  canSell: boolean;
  /** Why a phone sale can't be made here, or null. */
  reason: string | null;
  rows: { clip: Clip; offers: BuyerOffer[] }[];
}

function offerOf(clip: Clip, buyer: Buyer, state: RunState, data: KitData): BuyerOffer {
  const o = offer(clip, buyer, { clockSec: state.clockSec ?? 0, priceMultiplierTonight: state.priceMultiplierTonight, live: false }, data);
  return o.ok
    ? { buyerId: buyer.id, name: buyer.name, ok: true, cents: o.cents, staticAdded: o.staticAdded, text: '' }
    : { buyerId: buyer.id, name: buyer.name, ok: false, cents: 0, staticAdded: 0, text: o.text };
}

/** Every clip the run holds, with each buyer's offer at the run's clock, and whether a phone sale works here. */
export function saleOffers(state: RunState, data: KitData): SaleOffers {
  const { bars } = barsAt(state.location, state, data);
  const canSell = canDo('sellByPhone', bars, data.game);
  return {
    bars,
    canSell,
    reason: canSell ? null : noSignalReason('sellByPhone', bars, data.game),
    rows: state.clips.map((clip) => ({ clip, offers: data.economy.buyers.map((b) => offerOf(clip, b, state, data)) })),
  };
}

export interface DawnReport {
  night: number;
  nights: number;
  /** The last night of the run (Next goes to the ending). */
  last: boolean;
  sold: Sale[];
  lost: number;
  cents: number;
  static: number;
  rentPaid: boolean | null;
}

/** The night just ended (the last history record), or null before the first dawn. */
export function dawnReport(state: RunState, data: KitData): DawnReport | null {
  const rec = state.history.at(-1);
  if (!rec) return null;
  return {
    night: rec.night,
    nights: data.game.nights,
    last: rec.night >= data.game.nights,
    sold: rec.sold,
    lost: rec.lost.length,
    cents: state.meters.cash,
    static: state.meters.static,
    rentPaid: rec.rentPaid,
  };
}
