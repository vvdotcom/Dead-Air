// Exposure (entities facing the lens) and the view of a clip that buyers price (Req 3, design D1, D8).
import type { ClipCategory } from '../data/types.ts';
import { tidy } from '../meters/bounds.ts';
import type { TapeConfig } from './config.ts';
import { hiddenOf, keptIn, timeline } from './edit.ts';
import type { TapeClip, TapeEdit } from './types.ts';

/**
 * Σ over entities of exposurePerEntityMinute × minutes of the edited clip in which the entity is seen facing the lens.
 * An entity counts once per sample, however many of its objects are in frame. Hides and cuts only remove samples.
 */
export function exposureOf(clip: TapeClip, edits: readonly TapeEdit[], cfg: TapeConfig): number {
  const tl = timeline(clip, edits);
  const hidden = hiddenOf(edits);
  const samples = new Map<string, number>();
  for (const span of clip.spans) {
    const kept = keptIn(span, tl);
    if (kept === 0) continue;
    const facing = new Set<string>();
    for (const s of span.seen) if (s.entity && s.state.facingLens === true && !hidden.has(s.of)) facing.add(s.of);
    for (const of of facing) samples.set(of, (samples.get(of) ?? 0) + kept);
  }
  let total = 0;
  for (const count of samples.values()) total += tidy((cfg.exposurePerEntityMinute * count) / (cfg.samplesPerSecond * 60));
  return tidy(total);
}

/** The fields of an economy clip, from the edited view. */
export interface SaleView {
  category: ClipCategory;
  minutes: number;
  entityId: string | null;
  exposure: number;
}

/** Entities seen in the raw clip, and those still seen after the edits, in capture order. */
export function entitiesOf(clip: TapeClip, edits: readonly TapeEdit[]): { raw: string[]; visible: string[] } {
  const tl = timeline(clip, edits);
  const hidden = hiddenOf(edits);
  const raw: string[] = [];
  const visible: string[] = [];
  for (const span of clip.spans) {
    const kept = keptIn(span, tl) > 0;
    for (const s of span.seen) {
      if (!s.entity) continue;
      if (!raw.includes(s.of)) raw.push(s.of);
      if (kept && !hidden.has(s.of) && !visible.includes(s.of)) visible.push(s.of);
    }
  }
  return { raw, visible };
}

/**
 * How buyers see the clip (design D8). `main` and `banish` clips keep their kind and carry no exposure (their Static
 * is the flat `staticOnSell` of the economy). Footage is `entity-kept` while an entity is still seen,
 * `entity-trimmed` once the edits removed every entity, else `ordinary`.
 */
export function saleView(clip: TapeClip, edits: readonly TapeEdit[], cfg: TapeConfig): SaleView {
  const tl = timeline(clip, edits);
  const minutes = tidy(tl.length / (cfg.samplesPerSecond * 60));
  const { raw, visible } = entitiesOf(clip, edits);
  if (clip.kind !== 'footage') return { category: clip.kind, minutes, entityId: raw[0] ?? null, exposure: 0 };
  if (visible.length > 0) return { category: 'entity-kept', minutes, entityId: visible[0] ?? null, exposure: exposureOf(clip, edits, cfg) };
  if (raw.length > 0) return { category: 'entity-trimmed', minutes, entityId: raw[0] ?? null, exposure: 0 };
  return { category: 'ordinary', minutes, entityId: null, exposure: 0 };
}
