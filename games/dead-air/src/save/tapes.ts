// NIGHT STRINGER's tapes (spec save-load): the run at the motel, at Dusk, recorded on one of four tapes (AUTO at every
// Dusk; TAPE 1-3 by hand at the tape shelf) and played back to that night's Dusk. Desktop: window.deadair.saves (the
// main process writes <userData>/saves atomically with .bak); web: localStorage, every access in try/catch.
import {
  buildEnvelope,
  compileCheck,
  DesktopSaveStore,
  LocalSaveStore,
  openEnvelope,
  SaveError,
  SLOT_IDS,
  type DesktopSaves,
  type Envelope,
  type SaveLabel,
  type SaveStore,
  type SlotId,
} from 'horror-kit';
import envelopeSchema from '../../../../packages/horror-kit/schemas/save-envelope.schema.json';
import gameData from '../../data/game.json';
import stateSchema from '../../schemas/save-state.schema.json';
import pkg from '../../package.json';
import { gameContext } from '../data/game-data.ts';
import type { LiveRun } from '../scenes/live-run.ts';
import { resumedRun } from '../scenes/night-run.ts';
import { gameMigrations } from './migrations.ts';

const S = gameData.save;
export const GAME_ID = 'dead-air';

export interface SaveState {
  format: 'night-stringer-run';
  run: ReturnType<LiveRun['state']>;
  playSeconds: number;
}

/** What the shelf shows for a slot. */
export interface ShelfTape {
  slot: SlotId;
  label: SaveLabel | null;
  savedAt: string | null;
  /** Failed to play: why; and whether the older recording (.bak) plays. */
  damaged: string | null;
  backup: boolean;
}

declare global {
  interface Window {
    deadair?: { platform: string; saves?: DesktopSaves };
  }
}

let store: SaveStore | null | undefined;

/** The store for this build, or null when saving is off for this session (no storage). */
export function saveStore(): SaveStore | null {
  if (store !== undefined) return store;
  const bridge = typeof window !== 'undefined' ? window.deadair?.saves : undefined;
  if (bridge) store = new DesktopSaveStore(bridge);
  else {
    try {
      const ls = window.localStorage;
      ls.getItem(`${S.webKeyPrefix}probe`);
      store = new LocalSaveStore(ls, S.webKeyPrefix, S.maxBytes);
    } catch {
      store = null;
    }
  }
  return store;
}

let checks: { envelope: ReturnType<typeof compileCheck>; state: ReturnType<typeof compileCheck> } | null = null;
function schemaChecks(): NonNullable<typeof checks> {
  checks ??= { envelope: compileCheck(envelopeSchema), state: compileCheck(stateSchema) };
  return checks;
}

const ctx = gameContext();

export function labelOf(run: LiveRun, finished = false): SaveLabel {
  const s = run.state();
  return { night: s.night, place: 'MOTEL - DUSK', cash: Math.round(s.meters.cash / 100), playSeconds: Math.round(run.playSeconds), finished };
}

/** Records the run (at Dusk) on a tape. Null when done, else the reason ("Couldn't record that tape: <reason>"). */
export async function recordTape(slot: SlotId, run: LiveRun): Promise<string | null> {
  const st = saveStore();
  if (!st) return 'saving is off for this session';
  if (run.state().phase !== 'dusk') return 'tapes are recorded at home only (the motel, at dusk)';
  try {
    const state: SaveState = { format: 'night-stringer-run', run: run.state(), playSeconds: Math.round(run.playSeconds) };
    const env = await buildEnvelope(state, { game: GAME_ID, gameVersion: pkg.version, stateVersion: S.stateVersion, slot, label: labelOf(run), savedAt: new Date().toISOString() });
    await st.write(slot, JSON.stringify(env));
    return null;
  } catch (e) {
    return e instanceof SaveError || e instanceof Error ? e.message : String(e);
  }
}

async function open(raw: string): ReturnType<typeof openEnvelope> {
  const c = schemaChecks();
  return openEnvelope(raw, { game: GAME_ID, stateVersion: S.stateVersion, checkEnvelope: c.envelope, checkState: c.state, migrations: gameMigrations(ctx), maxBytes: S.maxBytes });
}

/** The four slots as the shelf shows them. */
export async function readShelf(): Promise<ShelfTape[]> {
  const st = saveStore();
  const out: ShelfTape[] = [];
  for (const slot of SLOT_IDS) {
    const raw = st ? await st.read(slot) : null;
    if (raw === null) {
      out.push({ slot, label: null, savedAt: null, damaged: null, backup: false });
      continue;
    }
    const o = await open(raw);
    if (o.ok) out.push({ slot, label: o.envelope.label, savedAt: o.envelope.savedAt, damaged: null, backup: false });
    else {
      const bak = st ? await st.readBackup(slot) : null;
      const b = bak !== null ? await open(bak) : null;
      out.push({ slot, label: b?.ok ? b.envelope.label : null, savedAt: null, damaged: o.reason, backup: b?.ok === true });
    }
  }
  return out;
}

/** Plays a tape (or its older recording): the run resumed at that night's Dusk, or the reason it can't. */
export async function playTape(slot: SlotId, backup = false): Promise<{ run: LiveRun } | { error: string }> {
  const st = saveStore();
  if (!st) return { error: 'saving is off for this session' };
  const raw = backup ? await st.readBackup(slot) : await st.read(slot);
  if (raw === null) return { error: 'no tape there' };
  const o = await open(raw);
  if (!o.ok) return { error: o.damaged ? `DAMAGED TAPE: ${o.reason}` : o.reason };
  const state = o.state as SaveState;
  return { run: resumedRun(state.run, state.playSeconds) };
}

/** The most recent unfinished tape (Continue), or null. */
export async function continueSlot(): Promise<SlotId | null> {
  const shelf = (await readShelf()).filter((t) => t.label && !t.label.finished && t.damaged === null && t.savedAt);
  shelf.sort((a, b) => (b.savedAt ?? '').localeCompare(a.savedAt ?? ''));
  return shelf[0]?.slot ?? null;
}

/** At an ending: the AUTO tape's label says the run is finished (Req 2.4); no tape is deleted. */
export async function finishAuto(): Promise<void> {
  const st = saveStore();
  const raw = st ? await st.read('auto') : null;
  if (!st || raw === null) return;
  const o = await open(raw);
  if (!o.ok) return;
  const env = o.envelope as Envelope<SaveState>;
  const again = await buildEnvelope(o.state as SaveState, { game: GAME_ID, gameVersion: env.gameVersion, stateVersion: S.stateVersion, slot: 'auto', label: { ...env.label, finished: true }, savedAt: env.savedAt });
  try {
    await st.write('auto', JSON.stringify(again));
  } catch {
    // The label stays unfinished; nothing is lost.
  }
}

/** Tests: forget the cached store (a new page has a new one anyway). */
export function resetSaveStore(): void {
  store = undefined;
}
