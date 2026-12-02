// fast-check arbitraries for Commands on the real data: valid and invalid ids, odd quantities and minutes,
// plus `auto`, which the harness turns into a sensible Command for the current phase (to get deep into a night).
import * as fc from 'fast-check';
import { PHASES, type Command, type RunContext } from 'horror-kit';

export type FuzzCommand = Command | { type: 'auto'; pick: number };

export function commandArb(ctx: RunContext): fc.Arbitrary<FuzzCommand> {
  const d = ctx.data;
  const pick = <T>(xs: readonly T[]): fc.Arbitrary<T> => fc.constantFrom(...xs);
  const areaIds = pick([...d.area.areas.filter((a) => a.call !== undefined).map((a) => a.id), 'nowhere']);
  const spotIds = pick(['near', 'mid', 'far', 'nope']);
  const entityIds = pick([...d.entity.entities.map((e) => e.id), 'nobody']);
  const riderIds = pick([...d.riders.riders.map((r) => r.id), 'nobody']);
  const itemIds = pick([...d.items.items.map((i) => i.id), 'nothing']);
  const shopKeys = pick([...Object.keys(d.economy.shop), 'caviar']);
  const upgradeIds = pick([...d.upgrades.upgrades.map((u) => u.id), 'jetpack']);
  const buyerIds = pick([...d.economy.buyers.map((b) => b.id), 'nobody']);
  const eventIds = pick([...d.events.roadEvents.map((e) => e.id), 'nothing']);
  const clipIds = pick(['clip-1', 'clip-2', 'clip-3', 'clip-4', 'clip-5', 'clip-9']);
  const wheres = pick([...d.area.areas.flatMap((a) => (a.signal ?? []).map((s) => s.where)), 'nowhere']);
  const outcomes = pick([...Object.keys(d.standoff.outcomes), 'cry']);
  const minutes = pick([0, 0.1, 1, 2, 5, 10, 30, 90, -1]);
  const qty = fc.integer({ min: -1, max: 20 });
  const t = <T extends string>(type: T) => fc.constant(type);

  const one = (arbitrary: fc.Arbitrary<FuzzCommand>, weight = 1) => ({ arbitrary, weight });
  return fc.oneof(
    one(fc.record({ type: t('auto'), pick: fc.nat(50) }), 30),
    one(fc.record({ type: t('buy'), key: shopKeys, qty })),
    one(fc.record({ type: t('buyUpgrade'), id: upgradeIds })),
    one(fc.record({ type: t('pickRider'), id: fc.option(riderIds, { nil: null }) })),
    one(fc.record({ type: t('pickCall'), areaId: areaIds })),
    one(fc.record({ type: t('skipNight') })),
    one(fc.record({ type: t('chooseOption'), eventId: eventIds, index: fc.integer({ min: -1, max: 4 }) })),
    one(fc.record({ type: t('arrive') })),
    one(fc.record({ type: t('park'), spotId: spotIds })),
    one(fc.record({ type: t('explore'), minutes })),
    one(fc.record({ type: t('record'), minutes, category: pick(['ordinary', 'entity-kept'] as const), entityId: fc.option(entityIds, { nil: null }) })),
    one(fc.record({ type: t('walkToSpot'), where: wheres })),
    one(fc.record({ type: t('walkFromSpot') })),
    one(fc.record({ type: t('walkToVan') })),
    one(fc.record({ type: t('walkToArea') })),
    one(fc.record({ type: t('triggerLesser'), entityId: entityIds })),
    one(fc.record({ type: t('setChainComplete'), value: fc.boolean() })),
    one(fc.record({ type: t('confront') })),
    one(fc.record({ type: t('resolveConfrontation'), choice: pick(['film', 'banish', 'escape'] as const) })),
    one(fc.record({ type: t('useItem'), itemId: itemIds })),
    one(fc.record({ type: t('idle'), minutes })),
    one(fc.record({ type: t('swapBattery') })),
    one(fc.record({ type: t('swapCassette') })),
    one(fc.record({ type: t('vanVisit') })),
    one(fc.record({ type: t('trim'), clipId: clipIds })),
    one(fc.record({ type: t('burn'), clipId: clipIds })),
    one(fc.record({ type: t('sell'), clipId: clipIds, buyerId: buyerIds })),
    one(fc.record({ type: t('driveToHighway') })),
    one(fc.record({ type: t('endNight') })),
    one(fc.record({ type: t('goToDawn') })),
    one(fc.record({ type: t('nextNight') })),
    one(fc.record({ type: t('standoffOutcome'), outcome: outcomes })),
    one(fc.record({ type: t('standoffAct'), action: pick([...d.standoff.actions.map((a) => a.id), 'dance']), item: itemIds })),
    one(fc.record({ type: t('standoffEndRound') })),
    one(fc.record({ type: t('tick'), steps: fc.integer({ min: -1, max: 40 }) })),
    one(fc.record({ type: t('note'), text: fc.string({ maxLength: 8 }) })),
    one(fc.record({ type: t('debugJump'), phase: pick(PHASES) })),
    one(fc.record({ type: t('debugGrantItem'), itemId: itemIds, qty })),
    one(fc.record({ type: t('debugRiderLeaves'), riderId: riderIds })),
  );
}

export const seedArb = fc.integer({ min: 0, max: 0xffffffff });
