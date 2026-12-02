// Entering a phase: check the transition table, then run the phase's entry effects (design §10.3).
import { applyHomeDusk } from '../home/home.ts';
import { changeMeter } from '../meters/meters.ts';
import { srcOf } from '../core/log.ts';
import { drawEvents, eligibleEvents, roadEntry, roadSeer } from '../road/deck.ts';
import { canTransition } from './phases.ts';
import { closeLiveRecording } from './live-record.ts';
import { endingById, evaluateEnding } from './endings.ts';
import type { Log, Phase, RunContext, RunState } from './state.ts';

type Entry = (state: RunState, ctx: RunContext, log: Log) => void;

/** Cursed tapes leak Static every night they are carried or in the van (spec finishers C). */
function leakCursedTapes(state: RunState, ctx: RunContext, log: Log): void {
  const fin = ctx.data.game.combat?.finishers;
  if (!fin || fin.leakPerNight === 0) return;
  const tapes = new Set(ctx.data.entity.entities.map((e) => e.combat?.cursedTape).filter((t): t is string => typeof t === 'string'));
  let n = 0;
  for (const id of tapes) n += (state.inventory[id] ?? 0) + state.stash.filter((p) => p.item === id).length;
  if (n > 0) changeMeter(state, 'static', fin.leakPerNight * n, [srcOf('game', 'combat', 'finishers', 'leakPerNight')], `${n} cursed tape(s) leak`, ctx, log);
}

/** Start-of-night reset (Req 4.5, 8.4). */
function enterDusk(state: RunState, ctx: RunContext, log: Log): void {
  const g = ctx.data.game;
  state.clockSec = null;
  state.location = { kind: 'motel', spot: null };
  changeMeter(state, 'nerve', g.start.nerve - state.meters.nerve, [srcOf('game', 'start', 'nerve')], 'night reset', ctx, log);
  changeMeter(state, 'noise', -state.meters.noise, [srcOf('game', 'noise')], 'night reset', ctx, log);
  state.priceMultiplierTonight = 1;
  state.upgradesBoughtTonight = 0;
  state.rider = null;
  state.chainComplete = false;
  state.call = null;
  state.parking = null;
  state.drive = null;
  state.pendingStandoff = null;
  state.fight = null;
  state.body = null;
  state.flags.omen = null;
  state.flags.inside = [];
  // Tonight's standoff outcomes, lies and van visits start again; the wants learned stay (spec standoff Req 5.6).
  state.lesser.tonight = {};
  state.lesser.last = null;
  state.tonight = { sold: [], lost: [] };
  leakCursedTapes(state, ctx, log);
  // The house (spec home-base): its upgrades at dusk, and whether something knocks.
  applyHomeDusk(state, ctx, log);
  log('info', `autosave point dusk-start, night ${state.night} (logged only, nothing is written)`, { night: state.night, autosave: 'dusk-start' }, [
    srcOf('game', 'save', 'autosave'),
  ]);
}

/** On the road: the clock runs, and tonight's road events are drawn (Req 7.1, 7.10). */
function enterDrive(state: RunState, ctx: RunContext, log: Log): void {
  state.location = { kind: 'road', spot: null };
  if (state.clockSec === null) state.clockSec = 0;
  if (state.drive !== null) return;
  state.drive = { eventIds: [], resolved: {}, driveMinutesCut: 0 };
  const road = roadEntry(ctx.data);
  if (!road || road.eventsPerDrive === 0) return;
  const eligible = eligibleEvents(state, ctx.data).map((e) => e.id);
  const drawn = drawEvents(ctx.rng, state.rngState, eligible, road.eventsPerDrive);
  state.rngState = drawn.rngState;
  state.drive.eventIds = drawn.ids;
  log('info', `road events drawn: ${drawn.ids.join(', ') || 'none'} (from ${eligible.length} eligible)`, { drawn: drawn.ids.join(','), eligible: eligible.length }, [
    srcOf('area', 'areas', road.index, 'eventsPerDrive'),
  ]);
  const seer = roadSeer(state, ctx.data);
  if (seer && drawn.ids.length > 0) {
    const titles = drawn.ids.map((id) => ctx.data.events.roadEvents.find((e) => e.id === id)?.title ?? id);
    log('info', `${seer.name} knows the road: ${titles.join(', ')}`, { rider: seer.id, foresee: drawn.ids.join(',') }, [
      srcOf('riders', 'riders', ctx.data.riders.riders.indexOf(seer), 'skill', 'road', 'foresee'),
    ]);
  }
  for (const id of drawn.ids) {
    const i = ctx.data.events.roadEvents.findIndex((e) => e.id === id);
    const omen = ctx.data.events.roadEvents[i]?.omen;
    if (omen !== undefined) {
      state.flags.omen = omen;
      log('info', `omen tonight: ${omen}`, { omen, event: id }, [srcOf('events', 'roadEvents', i, 'omen')]);
    }
  }
}

function enterArea(state: RunState): void {
  state.location = { kind: 'area', spot: null };
}

function enterVan(state: RunState): void {
  state.location = { kind: 'van', spot: null };
}

function enterSell(state: RunState): void {
  if (state.location.kind !== 'highway') state.location = { kind: 'van', spot: null };
}

function enterDawn(state: RunState, ctx: RunContext, log: Log): void {
  const rent = ctx.data.game.rent;
  if (state.clips.length > 0) {
    state.tonight.lost.push(...state.clips);
    log('info', `${state.clips.length} unsold clip(s) lost at dawn`, { lost: state.clips.length });
    state.clips = [];
  }
  let rentPaid: boolean | null = null;
  if (state.night === rent.dueAtDawnOfNight) {
    const due = Math.round(rent.amount * 100);
    if (state.meters.cash >= due) {
      changeMeter(state, 'cash', -due, [srcOf('game', 'rent', 'amount')], 'rent paid', ctx, log);
      rentPaid = true;
    } else {
      log('info', `rent not paid: $${(state.meters.cash / 100).toFixed(2)} of $${rent.amount.toFixed(2)}`, { cash: state.meters.cash, due }, [
        srcOf('game', 'rent', 'amount'),
      ]);
      rentPaid = false;
    }
    state.rentPaid = rentPaid;
  }
  state.history.push({ night: state.night, call: state.call, sold: [...state.tonight.sold], lost: [...state.tonight.lost], rentPaid });
  // Tonight's call is answered: it leaves the scanner list (spec night-loop). A confrontation may have set it already.
  if (state.call !== null && state.areas[state.call] === 'open') {
    state.areas[state.call] = 'done';
    log('info', `${state.call} is answered: off the scanner`, { area: state.call, areaDone: true });
  }
}

function enterEnded(state: RunState, ctx: RunContext, log: Log): void {
  if (state.ending === null) state.ending = evaluateEnding(state, ctx.data);
  const ending = endingById(ctx.data, state.ending.id);
  log('info', `ending: ${ending?.title ?? state.ending.id}${state.ending.modifier ? ` + ${state.ending.modifier}` : ''}`, {
    ending: state.ending.id,
    modifier: state.ending.modifier,
  });
}

const ENTRY: Record<Phase, Entry> = {
  dusk: enterDusk,
  drive: enterDrive,
  park: () => undefined,
  area: enterArea,
  van: enterVan,
  confrontation: () => undefined,
  sell: enterSell,
  dawn: enterDawn,
  ended: enterEnded,
};

export function enterPhase(state: RunState, to: Phase, ctx: RunContext, log: Log, opts: { debug?: boolean } = {}): void {
  const from = state.phase;
  const debug = opts.debug === true;
  if (!debug && !canTransition(from, to)) throw new Error(`illegal transition ${from} -> ${to}`);
  // A phase change ends any held recording (halts included).
  closeLiveRecording(state, 'stopped', ctx, log);
  // Leaving the area puts the camera light out and forgets the pose (spec exploration Req 6.5).
  if (to !== 'area') {
    state.explore.at = null;
    state.explore.light = false;
  }
  state.phase = to;
  log('transition', `${from} -> ${to}${debug ? ' (debug jump)' : ''}`, { from, to, debug });
  ENTRY[to](state, ctx, log);
}

/** Entry effects of the first phase of a run (no transition). */
export function enterFirstPhase(state: RunState, ctx: RunContext, log: Log): void {
  ENTRY[state.phase](state, ctx, log);
}
