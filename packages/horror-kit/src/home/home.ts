// The player's house (spec home-base): rooms owned or bought, upgrades bought for owned rooms, what they do at every
// dusk, the profile moved in from outside the tapes (`moveIn`, only ever adds), and the horror at the door once
// Static is high (`knock`). All optional: a game without `home` data has no house and nothing here runs.
import { srcOf } from '../core/log.ts';
import type { HomeData, HomeEffect, HomeUpgrade, KitData } from '../data/types.ts';
import { addItem } from '../economy/shop.ts';
import { meterBounds } from '../meters/bounds.ts';
import { changeMeter } from '../meters/meters.ts';
import type { HomeState, Log, RunContext, RunState } from '../run/state.ts';

/** A new house: the rooms that cost nothing. */
export function freshHome(home: HomeData): HomeState {
  return { rooms: home.rooms.filter((r) => r.price === 0).map((r) => r.id), upgrades: [], knock: null };
}

/** The run's house, filled in for an older save that has none (null without home data). */
export function homeOf(state: RunState, data: KitData): HomeState | null {
  if (!data.home) return null;
  state.home ??= freshHome(data.home);
  return state.home;
}

/** Where an upgrade is in the data: its room index, its own index, the upgrade. */
export function homeUpgradeAt(data: KitData, id: string): { r: number; u: number; up: HomeUpgrade; room: string } | null {
  const rooms = data.home?.rooms ?? [];
  for (let r = 0; r < rooms.length; r++) {
    const room = rooms[r];
    const u = room?.upgrades.findIndex((x) => x.id === id) ?? -1;
    const up = room?.upgrades[u];
    if (room && up) return { r, u, up, room: room.id };
  }
  return null;
}

export interface HomeEffects {
  staticAtDusk: number;
  giveAtDusk: Record<string, number>;
  cassetteAtDusk: number;
  chargePacks: boolean;
  upgradeDiscount: number;
  ward: boolean;
  /** The data path of each upgrade that adds to an effect (for the log's sources). */
  sources: Record<keyof HomeEffect, string[]>;
}

/** The owned upgrades' effects, summed (numbers), merged (items) or any-of (switches) (design D5). */
export function homeEffects(state: RunState, data: KitData, only?: readonly string[]): HomeEffects {
  const out: HomeEffects = {
    staticAtDusk: 0,
    giveAtDusk: {},
    cassetteAtDusk: 0,
    chargePacks: false,
    upgradeDiscount: 0,
    ward: false,
    sources: { staticAtDusk: [], giveAtDusk: [], cassetteAtDusk: [], chargePacks: [], upgradeDiscount: [], ward: [] },
  };
  for (const id of only ?? state.home?.upgrades ?? []) {
    const at = homeUpgradeAt(data, id);
    if (!at) continue;
    const e = at.up.effect;
    const src = (k: keyof HomeEffect): void => {
      out.sources[k].push(srcOf('home', 'rooms', at.r, 'upgrades', at.u, 'effect', k));
    };
    if (e.staticAtDusk) (out.staticAtDusk += e.staticAtDusk), src('staticAtDusk');
    if (e.cassetteAtDusk) (out.cassetteAtDusk += e.cassetteAtDusk), src('cassetteAtDusk');
    if (e.upgradeDiscount) (out.upgradeDiscount = Math.min(100, out.upgradeDiscount + e.upgradeDiscount)), src('upgradeDiscount');
    if (e.chargePacks) (out.chargePacks = true), src('chargePacks');
    if (e.ward) (out.ward = true), src('ward');
    if (e.giveAtDusk) {
      for (const [item, n] of Object.entries(e.giveAtDusk)) out.giveAtDusk[item] = (out.giveAtDusk[item] ?? 0) + n;
      src('giveAtDusk');
    }
  }
  return out;
}

/** Percent off a van upgrade from the house (0 without a house). */
export function homeDiscount(state: RunState, data: KitData): number {
  return data.home ? homeEffects(state, data).upgradeDiscount : 0;
}

export function buyRoom(state: RunState, id: string, ctx: RunContext, log: Log): string | null {
  const home = homeOf(state, ctx.data);
  if (!home || !ctx.data.home) return 'there is no house';
  const r = ctx.data.home.rooms.findIndex((x) => x.id === id);
  const room = ctx.data.home.rooms[r];
  if (!room) return `the house has no room "${id}"`;
  if (home.rooms.includes(id)) return `the ${room.name.toLowerCase()} is already yours`;
  const cost = Math.round(room.price * 100);
  if (state.meters.cash < cost) return `not enough cash: $${(state.meters.cash / 100).toFixed(2)} for $${room.price}`;
  changeMeter(state, 'cash', -cost, [srcOf('home', 'rooms', r, 'price')], `the ${room.name.toLowerCase()}`, ctx, log);
  home.rooms.push(id);
  log('info', `the ${room.name.toLowerCase()} is yours`, { room: id, cents: cost, roomBought: true }, [srcOf('home', 'rooms', r)]);
  return null;
}

export function buyHomeUpgrade(state: RunState, id: string, ctx: RunContext, log: Log): string | null {
  const home = homeOf(state, ctx.data);
  if (!home) return 'there is no house';
  const at = homeUpgradeAt(ctx.data, id);
  if (!at) return `the house has no upgrade "${id}"`;
  if (home.upgrades.includes(id)) return `${at.up.name} is already in`;
  if (!home.rooms.includes(at.room)) return `${at.up.name} needs the ${ctx.data.home?.rooms[at.r]?.name.toLowerCase() ?? at.room}`;
  const cost = Math.round(at.up.price * 100);
  if (state.meters.cash < cost) return `not enough cash: $${(state.meters.cash / 100).toFixed(2)} for $${at.up.price}`;
  changeMeter(state, 'cash', -cost, [srcOf('home', 'rooms', at.r, 'upgrades', at.u, 'price')], at.up.name, ctx, log);
  home.upgrades.push(id);
  log('info', `${at.up.name} in the ${ctx.data.home?.rooms[at.r]?.name.toLowerCase() ?? at.room}${at.up.text ? ` (${at.up.text.toLowerCase()})` : ''}`, { upgrade: id, room: at.room, cents: cost, homeUpgrade: true }, [
    srcOf('home', 'rooms', at.r, 'upgrades', at.u),
  ]);
  return null;
}

/**
 * The profile kept outside the tapes moves into the run (spec home-base Req 6): rooms and upgrades it has that the run
 * lacks are added, nothing is taken away. The added upgrades' dusk effects apply now (it is dusk; they were there).
 */
export function moveIn(state: RunState, rooms: readonly string[], upgrades: readonly string[], ctx: RunContext, log: Log): string | null {
  const home = homeOf(state, ctx.data);
  if (!home || !ctx.data.home) return 'there is no house';
  const known = new Set(ctx.data.home.rooms.map((r) => r.id));
  const bad = [...rooms.filter((r) => !known.has(r)), ...upgrades.filter((u) => homeUpgradeAt(ctx.data, u) === null)];
  if (bad.length > 0) return `the house has no ${bad.map((b) => `"${b}"`).join(', ')}`;
  const newRooms = rooms.filter((r) => !home.rooms.includes(r));
  home.rooms.push(...newRooms);
  const newUps = upgrades.filter((u) => !home.upgrades.includes(u) && home.rooms.includes(homeUpgradeAt(ctx.data, u)?.room ?? ''));
  home.upgrades.push(...newUps);
  log('info', newRooms.length + newUps.length > 0 ? `moved in: ${[...newRooms, ...newUps].join(', ')}` : 'moved in: nothing new', { rooms: newRooms.length, upgrades: newUps.length, movedIn: true });
  if (newUps.length > 0) duskEffects(state, ctx, log, newUps);
  return null;
}

/** The upgrades' dusk effects (all owned, or only `only`). */
function duskEffects(state: RunState, ctx: RunContext, log: Log, only?: readonly string[]): void {
  const e = homeEffects(state, ctx.data, only);
  if (e.staticAtDusk > 0 && state.meters.static > 0) changeMeter(state, 'static', -e.staticAtDusk, e.sources.staticAtDusk, 'the house at dusk', ctx, log);
  for (const [item, n] of Object.entries(e.giveAtDusk)) addItem(state, item, n, ctx, log, 'from the house');
  if (e.cassetteAtDusk > 0) {
    const minutes = ctx.data.game.start.cassetteMinutes;
    for (let n = 0; n < e.cassetteAtDusk; n++) {
      const id = `cassette-${state.nextCassetteNo}`;
      state.nextCassetteNo += 1;
      state.cassettes.push({ id, minutesLeft: minutes });
      if (state.activeCassette === null) state.activeCassette = id;
    }
    log('info', `from the house: ${e.cassetteAtDusk} blank cassette(s) of ${minutes} min`, { qty: e.cassetteAtDusk, minutes }, [...e.sources.cassetteAtDusk, srcOf('game', 'start', 'cassetteMinutes')]);
  }
  if (e.chargePacks && state.packs.length > 0) {
    const full = meterBounds(ctx.data).battery.max ?? 0;
    state.packs = state.packs.map(() => full);
    log('info', `the charger at home: ${state.packs.length} battery pack(s) at ${full}%`, { packs: state.packs.length, charge: full }, e.sources.chargePacks);
  }
  if (e.ward && state.home?.knock) {
    log('info', `the light keeps ${state.home.knock} from the door`, { entity: state.home.knock, ward: true }, e.sources.ward);
    state.home.knock = null;
  }
}

/** Every dusk (from `enterDusk`): the upgrades' effects, then whether something knocks (Req 5.4, 7.1). */
export function applyHomeDusk(state: RunState, ctx: RunContext, log: Log): void {
  const home = homeOf(state, ctx.data);
  if (!home) return;
  home.knock = null;
  duskEffects(state, ctx, log);
  const k = ctx.data.home?.knock;
  if (!k || state.meters.static < k.staticAtLeast) return;
  if (homeEffects(state, ctx.data).ward) return;
  if (state.exorcised.includes(k.entity)) return;
  home.knock = k.entity;
  log('info', `something knocks at the door: ${k.entity} (Static ${state.meters.static} of ${k.staticAtLeast})`, { entity: k.entity, static: state.meters.static, knock: true }, [srcOf('home', 'knock', 'staticAtLeast')]);
}

/** Leaving for the night with the knock unanswered costs Nerve (Req 7.3). */
export function leaveHome(state: RunState, ctx: RunContext, log: Log): void {
  const k = ctx.data.home?.knock;
  if (!state.home?.knock || !k) return;
  log('info', `${state.home.knock} watched you leave`, { entity: state.home.knock, knockIgnored: true }, [srcOf('home', 'knock', 'ignoreNerve')]);
  if (k.ignoreNerve > 0) changeMeter(state, 'nerve', -k.ignoreNerve, [srcOf('home', 'knock', 'ignoreNerve')], 'the knock you left at the door', ctx, log);
  state.home.knock = null;
}
