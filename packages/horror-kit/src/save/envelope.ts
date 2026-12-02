// The save envelope (spec save-load Req 1.3, 4): a game's state wrapped with its versions, slot, time, label and a
// SHA-256 checksum of the canonical JSON of the state. Opening checks, in order (saves.md): size, JSON, the envelope
// schema, the game, the checksum, the state version (a newer one is refused; an older one is migrated step by step),
// then the state schema. Any failure but "newer" is a damaged tape.
import { canonicalJson, sha256Hex } from './checksum.ts';
import { migrateState, type Migrations } from './migrate.ts';
import { isSlotId, type SlotId } from './slots.ts';

export interface SaveLabel {
  night: number;
  place: string;
  cash?: number;
  dateStamp?: string;
  rider?: string | null;
  playSeconds: number;
  finished: boolean;
}

export interface Envelope<S = unknown> {
  format: 'horror-kit-save';
  envelopeVersion: 1;
  game: string;
  gameVersion: string;
  stateVersion: number;
  slot: SlotId;
  savedAt: string;
  label: SaveLabel;
  thumbnail?: string;
  checksum: string;
  state: S;
}

export interface EnvelopeMeta {
  game: string;
  gameVersion: string;
  stateVersion: number;
  slot: SlotId;
  label: SaveLabel;
  /** ISO time; the caller's clock (the kit never reads ambient time). */
  savedAt: string;
  thumbnail?: string;
}

export async function buildEnvelope<S>(state: S, meta: EnvelopeMeta): Promise<Envelope<S>> {
  if (!isSlotId(meta.slot)) throw new Error(`not a slot: "${String(meta.slot)}"`);
  return {
    format: 'horror-kit-save',
    envelopeVersion: 1,
    game: meta.game,
    gameVersion: meta.gameVersion,
    stateVersion: meta.stateVersion,
    slot: meta.slot,
    savedAt: meta.savedAt,
    label: meta.label,
    ...(meta.thumbnail ? { thumbnail: meta.thumbnail } : {}),
    checksum: await sha256Hex(canonicalJson(state)),
    state,
  };
}

/** A schema check: null when valid, else the first problem. */
export type Check = (value: unknown) => string | null;

export interface EnvelopeOpenOptions {
  game: string;
  stateVersion: number;
  checkEnvelope: Check;
  checkState: Check;
  migrations: Migrations;
  maxBytes: number;
}

export type Opened =
  | { ok: true; envelope: Envelope; state: unknown; migratedFrom: number | null }
  | { ok: false; reason: string; damaged: boolean };

const damaged = (reason: string): Opened => ({ ok: false, reason, damaged: true });

export async function openEnvelope(raw: string, opts: EnvelopeOpenOptions): Promise<Opened> {
  if (raw.length > opts.maxBytes) return damaged(`the tape is over ${opts.maxBytes} bytes`);
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return damaged('the tape is not JSON');
  }
  const bad = opts.checkEnvelope(value);
  if (bad !== null) return damaged(`envelope: ${bad}`);
  const env = value as Envelope;
  if (env.game !== opts.game) return damaged(`a tape of "${env.game}", not "${opts.game}"`);
  if ((await sha256Hex(canonicalJson(env.state))) !== env.checksum) return damaged('the checksum does not match');
  if (env.stateVersion > opts.stateVersion) return { ok: false, reason: `this tape needs game version ${env.gameVersion} or newer (state version ${env.stateVersion})`, damaged: false };
  let state = env.state;
  let migratedFrom: number | null = null;
  if (env.stateVersion < opts.stateVersion) {
    try {
      state = migrateState(state, env.stateVersion, opts.stateVersion, opts.migrations);
      migratedFrom = env.stateVersion;
    } catch (e) {
      return damaged(`migration: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  const badState = opts.checkState(state);
  if (badState !== null) return damaged(`state: ${badState}`);
  return { ok: true, envelope: env, state, migratedFrom };
}
