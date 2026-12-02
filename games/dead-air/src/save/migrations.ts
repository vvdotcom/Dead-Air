// NIGHT STRINGER's state migrations (saves.md): one step per state version.
// v1 -> v2: the planning-pass shape (save-state.v1.schema.json, test/fixtures/save-v1.json) becomes the kit's run state
// at that night's Dusk (spec save-load: tapes are recorded and played at home only). What a Dusk keeps comes across:
// seed and RNG state, the night, cash, meters, packs, cassettes, carried items, upgrades, answered areas, riders who
// left, rent; tonight's place in the night and the clips (unsold clips never outlive a dawn) do not.
import { initialState, type Migrations, type RunContext } from 'horror-kit';

interface V1 {
  runSeed: number;
  rng: { state: number[] };
  night: number;
  areasDone: { area: string; outcome: string }[];
  cash: number;
  rentPaid: boolean;
  meters: { nerve: number; static: number; conscience: number; gas: number; batteryPacks: number[]; cassettes: { id: string; minutesLeft: number }[] };
  inventory: { grid: { item: string; count?: number }[] };
  upgrades: string[];
  rider: { departed: string[] };
  stats?: { playSeconds?: number };
}

export function v1ToV2(old: unknown, ctx: RunContext): unknown {
  const v = old as V1;
  const run = initialState(v.runSeed, ctx);
  run.rngState = (v.rng.state[0] ?? run.rngState) >>> 0;
  run.night = v.night;
  run.meters = { ...run.meters, nerve: v.meters.nerve, static: v.meters.static, conscience: v.meters.conscience, gas: v.meters.gas, cash: Math.round(v.cash * 100) };
  run.packs = [...v.meters.batteryPacks];
  run.activePack = run.packs.length > 0 ? 0 : null;
  run.cassettes = v.meters.cassettes.map((c) => ({ id: c.id, minutesLeft: c.minutesLeft }));
  run.activeCassette = run.cassettes[0]?.id ?? null;
  const items = new Set(ctx.data.items.items.map((i) => i.id));
  for (const p of v.inventory.grid) if (items.has(p.item)) run.inventory[p.item] = (run.inventory[p.item] ?? 0) + (p.count ?? 1);
  const upgrades = new Set(ctx.data.upgrades.upgrades.map((u) => u.id));
  run.upgrades = v.upgrades.filter((u) => upgrades.has(u));
  for (const a of v.areasDone) if (a.area in run.areas) run.areas[a.area] = a.outcome === 'escape' ? 'lost' : 'done';
  run.ridersLeft = [...v.rider.departed];
  run.rentPaid = v.night > ctx.data.game.rent.dueAtDawnOfNight ? v.rentPaid : null;
  return { format: 'night-stringer-run', run, playSeconds: v.stats?.playSeconds ?? 0 };
}

export function gameMigrations(ctx: RunContext): Migrations {
  return { 1: (s) => v1ToV2(s, ctx) };
}
