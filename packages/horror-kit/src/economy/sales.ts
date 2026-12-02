// Selling a clip: by phone (signal, time, deadline) or live through the mast (Req 6.7, 6.8, 6.11).
import { srcOf } from '../core/log.ts';
import type { Buyer } from '../data/types.ts';
import { stepsForMinutes } from '../meters/clock.ts';
import { changeMeter } from '../meters/meters.ts';
import { barsAt, canDo, noSignalReason } from '../meters/signal.ts';
import { advance } from '../meters/time.ts';
import type { Log, RunContext, RunState } from '../run/state.ts';
import type { Clip } from './clips.ts';
import { buyerIndex, offer, type Offer } from './offers.ts';
import { sellTape } from '../run/tape-bridge.ts';
import { hasEffect } from './upgrades.ts';

function applySale(state: RunState, clip: Clip, buyer: Buyer, o: Extract<Offer, { ok: true }>, how: string, ctx: RunContext, log: Log): void {
  state.clips = state.clips.filter((c) => c.id !== clip.id);
  sellTape(state, clip);
  const i = buyerIndex(ctx.data, buyer.id);
  log(
    'info',
    `${how}: ${clip.id} (${clip.minutes} min ${clip.category}) to ${buyer.name} for $${o.cents / 100}, Static +${o.staticAdded}`,
    { clip: clip.id, buyer: buyer.id, cents: o.cents, staticAdded: o.staticAdded, ...o.inputs },
    o.src,
  );
  changeMeter(state, 'cash', o.cents, o.src, `sale to ${buyer.id}`, ctx, log);
  changeMeter(state, 'static', o.staticAdded, o.src, `sale to ${buyer.id}`, ctx, log);
  if (buyer.strengthensEntity === true && clip.entityId !== null && !state.flags.stronger.includes(clip.entityId)) {
    state.flags.stronger.push(clip.entityId);
    log('info', `${clip.entityId} is one step stronger for the rest of the run`, { entity: clip.entityId }, [srcOf('economy', 'buyers', i, 'strengthensEntity')]);
  }
  state.tonight.sold.push({ night: state.night, buyerId: buyer.id, clip, cents: o.cents, staticAdded: o.staticAdded });
}

/** Sells by phone. Returns the refusal reason, or null (also when the buyer closed during the call). */
export function sell(state: RunState, clipId: string, buyerId: string, ctx: RunContext, log: Log): string | null {
  const clip = state.clips.find((c) => c.id === clipId);
  const buyer = ctx.data.economy.buyers.find((b) => b.id === buyerId);
  if (!clip) return `no clip "${clipId}"`;
  if (!buyer) return `no buyer "${buyerId}"`;
  const { bars } = barsAt(state.location, state, ctx.data);
  if (!canDo('sellByPhone', bars, ctx.data.game)) return noSignalReason('sellByPhone', bars, ctx.data.game);
  const opts = { clockSec: state.clockSec ?? 0, priceMultiplierTonight: state.priceMultiplierTonight, live: false };
  const first = offer(clip, buyer, opts, ctx.data);
  if (!first.ok) return `${buyer.name}: ${first.text}`;
  const steps = stepsForMinutes(ctx.data.game, ctx.data.economy.actionMinutes.sell);
  if (steps === null) return 'economy.actionMinutes.sell is not a whole number of steps';
  advance(state, { steps, activity: 'passive', reason: `sale call to ${buyer.id}`, src: [srcOf('economy', 'actionMinutes', 'sell')] }, ctx, log);
  const o = offer(clip, buyer, { ...opts, clockSec: state.clockSec ?? 0 }, ctx.data);
  if (!o.ok) {
    log('info', `${buyer.name} ${o.text} during the call; ${clip.id} is not sold`, { clip: clip.id, buyer: buyer.id }, o.src);
    return null;
  }
  applySale(state, clip, buyer, o, 'sold', ctx, log);
  return null;
}

/** With sellLiveFullPrice installed, a new clip goes to the live-feed buyer at once (no signal, no time). */
export function sellLive(state: RunState, clip: Clip, ctx: RunContext, log: Log): void {
  if (!hasEffect(state, ctx.data, 'sellLiveFullPrice')) return;
  const buyer = ctx.data.economy.buyers.find((b) => b.liveFeed === true);
  if (!buyer) return;
  const o = offer(clip, buyer, { clockSec: state.clockSec ?? 0, priceMultiplierTonight: state.priceMultiplierTonight, live: true }, ctx.data);
  if (!o.ok) return;
  applySale(state, clip, buyer, o, 'sold live', ctx, log);
}
