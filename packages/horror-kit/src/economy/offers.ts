// What a buyer pays for a clip, and the Static it adds (Req 6.2–6.7). From data only.
import { srcOf } from '../core/log.ts';
import type { Buyer, KitData } from '../data/types.ts';
import { tidy } from '../meters/bounds.ts';
import { deadlineSec, priceMultiplier } from '../meters/clock.ts';
import { categoryKey, type Clip } from './clips.ts';

export interface OfferOptions {
  clockSec: number;
  priceMultiplierTonight: number;
  /** A live sale (sellLiveFullPrice): both multipliers are 1 and there is no deadline (Req 6.11). */
  live: boolean;
}

export type Offer =
  | { ok: true; cents: number; staticAdded: number; inputs: Record<string, number>; src: string[] }
  | { ok: false; reason: 'category' | 'deadline' | 'no-price'; text: string; src: string[] };

const PER_MINUTE = ['ordinary', 'entity-trimmed', 'entity-kept'] as const;

export function buyerIndex(data: KitData, buyerId: string): number {
  return data.economy.buyers.findIndex((b) => b.id === buyerId);
}

export function offer(clip: Clip, buyer: Buyer, opts: OfferOptions, data: KitData): Offer {
  const b = buyerIndex(data, buyer.id);
  const base = (...path: (string | number)[]) => srcOf('economy', 'buyers', b, ...path);
  if (!buyer.buys.includes(clip.category)) return { ok: false, reason: 'category', text: "won't buy", src: [base('buys')] };
  const deadline = deadlineSec(buyer, data.game);
  if (!opts.live && opts.clockSec >= deadline) return { ok: false, reason: 'deadline', text: `closed at ${buyer.deadline}`, src: [base('deadline')] };

  const key = categoryKey(clip.category);
  const src: string[] = [];
  let price: number | undefined;
  if ((PER_MINUTE as readonly string[]).includes(clip.category)) {
    const rate = buyer.pricePerMinute[key as keyof Buyer['pricePerMinute']];
    if (rate !== undefined) {
      price = rate * clip.minutes;
      src.push(base('pricePerMinute', key));
    }
  } else {
    price = buyer.flat[key as keyof Buyer['flat']];
    if (price !== undefined) src.push(base('flat', key));
  }
  if (price === undefined) return { ok: false, reason: 'no-price', text: 'no price', src: [base()] };

  const buyerMultiplier = opts.live ? 1 : priceMultiplier(buyer, opts.clockSec, data.game);
  const tonightMultiplier = opts.live ? 1 : opts.priceMultiplierTonight;
  // A fight clip's footage value raises its price (spec combat task 21): x(1 + footage x priceBonusPerPoint).
  const bonus = data.game.combat?.footage.priceBonusPerPoint ?? 0;
  const footageMultiplier = clip.footage !== undefined && bonus > 0 ? tidy(1 + clip.footage * bonus) : 1;
  if (footageMultiplier !== 1) src.push(srcOf('game', 'combat', 'footage', 'priceBonusPerPoint'));
  if (buyer.priceDrops === true && !opts.live) src.push(srcOf('game', 'clock', 'priceDropPerHour'), base('priceDrops'));
  const dollars = Math.max(0, Math.round(tidy(price * buyerMultiplier * tonightMultiplier * footageMultiplier)));

  const econ = data.economy;
  let staticBase = 0;
  if (clip.category === 'entity-kept') {
    staticBase = econ.staticOnSell.entityKeptPerMinute * clip.minutes;
    src.push(srcOf('economy', 'staticOnSell', 'entityKeptPerMinute'));
  } else if (clip.category === 'main') {
    staticBase = econ.staticOnSell.mainFilmIt;
    src.push(srcOf('economy', 'staticOnSell', 'mainFilmIt'));
  }
  const exposureToStatic = data.game.meters.static.exposureToStatic;
  if (clip.exposure > 0) src.push(srcOf('game', 'meters', 'static', 'exposureToStatic'));
  src.push(base('staticMultiplier'));
  const staticAdded = Math.max(0, tidy((staticBase + clip.exposure * exposureToStatic) * buyer.staticMultiplier));

  return {
    ok: true,
    cents: dollars * 100,
    staticAdded,
    inputs: {
      price: tidy(price),
      minutes: clip.minutes,
      buyerMultiplier,
      tonightMultiplier,
      footageMultiplier,
      dollars,
      staticBase: tidy(staticBase),
      exposure: clip.exposure,
      exposureToStatic,
      staticMultiplier: buyer.staticMultiplier,
    },
    src,
  };
}
