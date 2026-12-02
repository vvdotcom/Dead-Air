// What each buyer offers for a tape clip: the economy's offer() on the edited view, no prices of its own (Req 5.5).
import type { KitData } from '../data/types.ts';
import type { Clip } from '../economy/clips.ts';
import { offer, type Offer, type OfferOptions } from '../economy/offers.ts';
import { tapeConfig } from './config.ts';
import { clipById } from './deck.ts';
import { editsOf } from './edit.ts';
import { saleView } from './exposure.ts';
import type { TapeClip, TapeDeck, TapeEdit } from './types.ts';

/** The economy clip for a tape clip and its edits. */
export function clipForSale(clip: TapeClip, edits: readonly TapeEdit[], data: KitData): Clip {
  const view = saleView(clip, edits, tapeConfig(data.game));
  return { id: clip.id, ...view, cassetteId: clip.cassetteId, areaId: clip.areaId, night: clip.night, tapeId: clip.id };
}

export interface TapeOffer {
  buyerId: string;
  offer: Offer;
}

/** One offer per buyer in data order (a buyer that won't buy gives its no-offer reason), or null for an unknown clip. */
export function tapeOffers(deck: TapeDeck, clipId: string, data: KitData, opts: OfferOptions): TapeOffer[] | null {
  const clip = clipById(deck, clipId);
  if (!clip) return null;
  const sale = clipForSale(clip, editsOf(deck, clipId), data);
  return data.economy.buyers.map((b) => ({ buyerId: b.id, offer: offer(sale, b, opts, data) }));
}
