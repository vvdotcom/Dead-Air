// A scripted player for tests on the real data: picks a sensible next Command from the state.
// Used by the scripted three-night run and by the property harness's `auto` Commands.
import { describeOption, offer, openCalls, type Command, type RunContext, type RunState } from 'horror-kit';

const CHOICES = ['film', 'banish', 'escape'] as const;

/** Next Command for a straightforward night; `pick` varies the choice where there is one. */
export function nextCommand(state: RunState, ctx: RunContext, pick = 0): Command | null {
  const data = ctx.data;
  if (state.pendingStandoff) {
    // Mostly play the standoff (a card or the end of the round); sometimes force an outcome (the debug shortcut).
    const actions = data.standoff.actions.map((a) => a.id);
    if (pick % 4 === 0) {
      const outcomes = Object.keys(data.standoff.outcomes);
      return { type: 'standoffOutcome', outcome: outcomes[pick % outcomes.length] ?? 'gone' };
    }
    if (pick % 4 === 1) return { type: 'standoffEndRound' };
    const action = actions[pick % actions.length] ?? 'wait';
    const item = Object.keys(state.inventory).find((id) => (state.inventory[id] ?? 0) > 0);
    return item === undefined ? { type: 'standoffAct', action } : { type: 'standoffAct', action, item };
  }
  switch (state.phase) {
    case 'dusk': {
      if (state.rider === null && pick % 3 === 0) {
        const r = data.riders.riders.find((x) => !state.ridersLeft.includes(x.id));
        if (r) return { type: 'pickRider', id: r.id };
      }
      if ((state.inventory['coffee'] ?? 0) === 0 && state.meters.cash >= 100) return { type: 'buy', key: 'coffee', qty: 1 };
      const call = openCalls(state, data)[pick % Math.max(1, openCalls(state, data).length)];
      return call ? { type: 'pickCall', areaId: call.id } : { type: 'skipNight' };
    }
    case 'drive': {
      const drive = state.drive;
      const open = drive?.eventIds.find((id) => !(id in drive.resolved));
      if (!open) return { type: 'arrive' };
      const event = data.events.roadEvents.find((e) => e.id === open);
      const options = (event?.options ?? []).map((_, i) => i).filter((i) => event && describeOption(event, i, state, data)?.requirement.met);
      return { type: 'chooseOption', eventId: open, index: options[pick % Math.max(1, options.length)] ?? 0 };
    }
    case 'park': {
      const spots = data.area.areas.find((a) => a.id === state.call)?.parking ?? [];
      return { type: 'park', spotId: spots[pick % Math.max(1, spots.length)]?.id ?? 'near' };
    }
    case 'area': {
      if (state.clips.length === 0 && state.activeCassette !== null) {
        const area = data.area.areas.find((a) => a.id === state.call);
        return pick % 2 === 0 || !area?.main
          ? { type: 'record', minutes: 2, category: 'ordinary', entityId: null }
          : { type: 'record', minutes: 1, category: 'entity-kept', entityId: area.main };
      }
      if (!state.chainComplete) return { type: 'setChainComplete', value: true };
      return { type: 'confront' };
    }
    case 'confrontation':
      return { type: 'resolveConfrontation', choice: CHOICES[(state.night + pick) % CHOICES.length] ?? 'film' };
    case 'van':
    case 'sell': {
      const clock = state.clockSec ?? 0;
      for (const clip of state.clips) {
        for (const buyer of data.economy.buyers) {
          const o = offer(clip, buyer, { clockSec: clock, priceMultiplierTonight: state.priceMultiplierTonight, live: false }, data);
          if (!o.ok) continue;
          if (state.location.kind !== 'highway' && state.upgrades.length === 0) return { type: 'driveToHighway' };
          return { type: 'sell', clipId: clip.id, buyerId: buyer.id };
        }
      }
      return state.phase === 'van' ? { type: 'endNight' } : { type: 'goToDawn' };
    }
    case 'dawn':
      return { type: 'nextNight' };
    case 'ended':
      return null;
  }
}
