import { describe, expect, it } from 'vitest';
import type { LogDraft } from '../core/log.ts';
import { fixtureCtx } from '../__fixtures__/ctx.ts';
import { secondsSinceStart } from '../meters/clock.ts';
import { deltaOf } from '../run/preview.ts';
import { initialState } from '../run/run.ts';
import { makeLog, type RunState } from '../run/state.ts';
import { addClip, burnClip, trimClip, type Clip } from './clips.ts';
import { offer } from './offers.ts';
import { sell, sellLive } from './sales.ts';
import { addItem, purchase } from './shop.ts';
import { buyUpgrade } from './upgrades.ts';

const ctx = fixtureCtx();
const [paper, wire] = ctx.data.economy.buyers as [NonNullable<(typeof ctx.data.economy.buyers)[0]>, NonNullable<(typeof ctx.data.economy.buyers)[1]>];
const at = (hhmm: string) => secondsSinceStart(ctx.data.game, hhmm);
const clip = (patch: Partial<Clip>): Clip => ({
  id: 'c',
  category: 'ordinary',
  minutes: 2,
  entityId: null,
  exposure: 0,
  cassetteId: 'cassette-1',
  areaId: 'old-mill',
  night: 1,
  ...patch,
});
const early = { clockSec: at('01:00'), priceMultiplierTonight: 1, live: false };

function setup(phase: RunState['phase'] = 'van'): { state: RunState; out: LogDraft[]; log: ReturnType<typeof makeLog> } {
  const state = initialState(1, ctx);
  state.phase = phase;
  state.call = 'old-mill';
  state.clockSec = at('01:00');
  state.location = { kind: 'highway', spot: null };
  const out: LogDraft[] = [];
  return { state, out, log: makeLog(state, ctx, out) };
}

describe("a fight clip's footage value (spec combat task 21)", () => {
  it('raises the price by x(1 + footage x priceBonusPerPoint), shown in the inputs; no bonus without the key', () => {
    const fight = fixtureCtx((d) => {
      d.game.combat = { footage: { bands: [0.5, 1, 0.7, 0.3], destroyed: 2, brokenArm: 0.5, secondsPerTurn: 8, priceBonusPerPoint: 0.25 } } as never;
    });
    const kept = clip({ category: 'entity-kept', entityId: 'shade', minutes: 2 });
    const plain = offer(kept, wire, early, fight.data);
    const filmed = offer({ ...kept, footage: 2 }, wire, early, fight.data);
    if (!plain.ok || !filmed.ok) throw new Error('refused');
    expect(filmed.cents).toBe(Math.round((plain.cents / 100) * 1.5) * 100);
    expect(filmed.inputs['footageMultiplier']).toBe(1.5);
    expect(filmed.src).toContain('game#/combat/footage/priceBonusPerPoint');
    const none = offer({ ...kept, footage: 2 }, wire, early, ctx.data);
    expect(none.ok && none.cents).toBe(plain.cents);
  });
});

describe('offer', () => {
  it('prices per-minute footage', () => {
    expect(offer(clip({ minutes: 2 }), paper, early, ctx.data)).toMatchObject({ ok: true, cents: 4000, staticAdded: 0 });
  });

  it('prices main and banish clips flat', () => {
    expect(offer(clip({ category: 'main', minutes: 0.75 }), paper, early, ctx.data)).toMatchObject({ ok: true, cents: 20000, staticAdded: 25 });
    expect(offer(clip({ category: 'banish', minutes: 0 }), paper, early, ctx.data)).toMatchObject({ ok: true, cents: 8000 });
  });

  it("is no-offer when the buyer won't buy the category", () => {
    expect(offer(clip({}), wire, early, ctx.data)).toMatchObject({ ok: false, reason: 'category', text: "won't buy" });
  });

  it('is no-offer at and after the deadline, not just before', () => {
    expect(offer(clip({}), paper, { ...early, clockSec: at('05:59') }, ctx.data).ok).toBe(true);
    expect(offer(clip({}), paper, { ...early, clockSec: at('06:00') }, ctx.data)).toMatchObject({ ok: false, reason: 'deadline' });
  });

  it('drops the price per hour after priceDropFrom, with the tonight multiplier on top, in whole dollars', () => {
    const late = { ...early, clockSec: at('05:10'), priceMultiplierTonight: 0.8 };
    // 20 * 3 min * 0.75 * 0.8 = 36
    expect(offer(clip({ minutes: 3 }), paper, late, ctx.data)).toMatchObject({ ok: true, cents: 3600 });
    // 20 * 1 * 0.75 * 0.8 = 12; 20 * 0.4667 = 9.33 -> $9 before the drop
    expect(offer(clip({ minutes: 7 / 15 }), paper, early, ctx.data)).toMatchObject({ cents: 900 });
  });

  it('adds Static for entity-kept footage, exposure included, times the buyer multiplier', () => {
    // (4 * 2 + 2 exposure * 2) * 2 = 24
    expect(offer(clip({ category: 'entity-kept', minutes: 2, exposure: 2 }), wire, early, ctx.data)).toMatchObject({ ok: true, cents: 20000, staticAdded: 24 });
  });

  it('a live sale ignores the deadline and both multipliers', () => {
    expect(offer(clip({}), paper, { clockSec: at('07:00'), priceMultiplierTonight: 0.5, live: true }, ctx.data)).toMatchObject({ ok: true, cents: 4000 });
  });

  it('never goes negative, even with negative inputs', () => {
    const o = offer(clip({ minutes: -5 }), paper, early, ctx.data);
    expect(o.ok && o.cents).toBe(0);
  });
});

describe('sell', () => {
  it('needs signal', () => {
    const { state, log } = setup();
    state.location = { kind: 'van', spot: null };
    addClip(state, { category: 'ordinary', minutes: 2, entityId: null, exposure: 0, cassetteId: null, areaId: null, night: 1 });
    expect(sell(state, 'clip-1', 'paper', ctx, log)).toBe('no signal: 0 bar(s) here, 1 needed for sellByPhone (plays no_service)');
  });

  it('takes the sale time, then pays, adds Static and logs it all once', () => {
    const { state, out, log } = setup();
    const c = addClip(state, { category: 'entity-kept', minutes: 2, entityId: 'shade', exposure: 2, cassetteId: 'cassette-1', areaId: 'old-mill', night: 1 });
    expect(sell(state, c.id, 'wire', ctx, log)).toBeNull();
    expect(state.clips).toEqual([]);
    expect(deltaOf(out)).toEqual({ clock: 300, cash: 20000, static: 24 });
    expect(state.flags.stronger).toEqual(['shade']);
    expect(state.tonight.sold).toHaveLength(1);
  });

  it('a call that runs past the deadline sells nothing but costs the time', () => {
    const { state, out, log } = setup();
    state.clockSec = at('05:57');
    addClip(state, { category: 'ordinary', minutes: 1, entityId: null, exposure: 0, cassetteId: null, areaId: null, night: 1 });
    expect(sell(state, 'clip-1', 'paper', ctx, log)).toBeNull();
    expect(state.clips).toHaveLength(1);
    expect(deltaOf(out).cash).toBeUndefined();
  });

  it('a call is re-priced at the time it ends', () => {
    const { state, out, log } = setup('sell');
    state.clockSec = at('04:58');
    addClip(state, { category: 'ordinary', minutes: 2, entityId: null, exposure: 0, cassetteId: null, areaId: null, night: 1 });
    sell(state, 'clip-1', 'paper', ctx, log);
    expect(deltaOf(out).cash).toBe(3000);
  });
});

describe('sellLive', () => {
  it('sells a new clip to the live-feed buyer at full price when the mast is installed', () => {
    const { state, out, log } = setup();
    state.upgrades.push('mast');
    state.clockSec = at('05:30');
    state.location = { kind: 'area', spot: null };
    const c = addClip(state, { category: 'ordinary', minutes: 2, entityId: null, exposure: 0, cassetteId: null, areaId: null, night: 1 });
    sellLive(state, c, ctx, log);
    expect(deltaOf(out)).toEqual({ cash: 4000 });
    expect(state.clips).toEqual([]);
  });

  it('does nothing without the upgrade', () => {
    const { state, out, log } = setup();
    const c = addClip(state, { category: 'ordinary', minutes: 2, entityId: null, exposure: 0, cassetteId: null, areaId: null, night: 1 });
    sellLive(state, c, ctx, log);
    expect(out).toEqual([]);
  });
});

describe('trim and burn', () => {
  it('trim cuts the entity out: entity-trimmed, exposure 0, takes the trim time', () => {
    const { state, out, log } = setup();
    const c = addClip(state, { category: 'entity-kept', minutes: 2, entityId: 'shade', exposure: 2, cassetteId: null, areaId: null, night: 1 });
    expect(trimClip(state, c.id, ctx, log)).toBeNull();
    expect(state.clips[0]).toMatchObject({ category: 'entity-trimmed', exposure: 0 });
    expect(deltaOf(out)).toEqual({ clock: 300 });
    expect(trimClip(state, c.id, ctx, log)).toContain('only entity-kept');
  });

  it('burning an entity clip lowers Static per minute; ordinary clips burn for nothing', () => {
    const { state, out, log } = setup();
    state.meters.static = 50;
    addClip(state, { category: 'entity-kept', minutes: 2, entityId: 'shade', exposure: 2, cassetteId: null, areaId: null, night: 1 });
    addClip(state, { category: 'ordinary', minutes: 2, entityId: null, exposure: 0, cassetteId: null, areaId: null, night: 1 });
    burnClip(state, 'clip-1', ctx, log);
    burnClip(state, 'clip-2', ctx, log);
    expect(state.meters.static).toBe(44);
    expect(state.clips).toEqual([]);
    expect(deltaOf(out)).toEqual({ clock: 600, static: -6 });
  });

  it('a banish clip cannot be burned, and the mast disables both', () => {
    const { state, log } = setup();
    addClip(state, { category: 'banish', minutes: 0, entityId: 'shade', exposure: 0, cassetteId: null, areaId: null, night: 1 });
    expect(burnClip(state, 'clip-1', ctx, log)).toContain('cannot be burned');
    state.upgrades.push('mast');
    expect(burnClip(state, 'clip-1', ctx, log)).toContain('disables');
    expect(trimClip(state, 'clip-1', ctx, log)).toContain('disables');
  });
});

describe('shop', () => {
  it('charges price × quantity once and adds the quantity', () => {
    const { state, out, log } = setup('dusk');
    expect(purchase(state, 'coffee', 3, ctx, log)).toBeNull();
    expect(state.inventory['coffee']).toBe(3);
    expect(deltaOf(out)).toEqual({ cash: -300 });
  });

  it('adds whole cents for fractional prices', () => {
    const { state, out, log } = setup('dusk');
    purchase(state, 'fuelPerGallon', 3, ctx, log);
    expect(deltaOf(out)).toEqual({ cash: -450, gas: 3 });
  });

  it('battery packs and cassettes become camera gear', () => {
    const { state, log } = setup('dusk');
    purchase(state, 'batteryPack', 1, ctx, log);
    purchase(state, 'cassette', 2, ctx, log);
    expect(state.packs).toEqual([100, 100]);
    expect(state.cassettes.map((c) => c.id)).toEqual(['cassette-1', 'cassette-2', 'cassette-3', 'cassette-4']);
    expect(state.inventory).toEqual({});
  });

  it('refuses without cash, over the tank, or a bad quantity, with no change', () => {
    const { state, out, log } = setup('dusk');
    expect(purchase(state, 'batteryPack', 4, ctx, log)).toContain('not enough cash');
    expect(purchase(state, 'fuelPerGallon', 6, ctx, log)).toContain('tank holds 10');
    expect(purchase(state, 'coffee', 0, ctx, log)).toContain('at least 1');
    expect(purchase(state, 'caviar', 1, ctx, log)).toContain('no "caviar"');
    expect(out).toEqual([]);
  });

  it('addItem gives an empty camera its first pack and cassette', () => {
    const { state, log } = setup('dusk');
    state.packs = [];
    state.activePack = null;
    addItem(state, 'battery-pack', 1, ctx, log, 'grant');
    expect(state.activePack).toBe(0);
  });
});

describe('upgrades', () => {
  it('one per dusk, not twice, charged at its price', () => {
    const { state, out, log } = setup('dusk');
    expect(buyUpgrade(state, 'antenna', ctx, log)).toBeNull();
    expect(deltaOf(out)).toEqual({ cash: -5000 });
    expect(buyUpgrade(state, 'belt', ctx, log)).toContain('only 1 upgrade per dusk');
    state.upgradesBoughtTonight = 0;
    expect(buyUpgrade(state, 'antenna', ctx, log)).toContain('already installed');
    expect(buyUpgrade(state, 'mast', ctx, log)).toContain('not enough cash');
  });

  it('effects the kit does not read are shown only', () => {
    const { state, out, log } = setup('dusk');
    buyUpgrade(state, 'belt', ctx, log);
    expect(out.at(-1)?.text).toContain('shown only: carryPacks, someGameOnlyKey');
  });
});
