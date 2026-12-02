// The Standoff scene's reader for window.__deadair (read-only, built only when a test calls it).
import { intentOf, reachLabel } from 'horror-kit';
import { standoffSceneOf } from '../data/standoff-data.ts';
import type { StandoffView } from '../dev/test-hook.ts';
import { sfxCounts } from '../stage/sfx.ts';
import type { StandoffScene } from './standoff.ts';

export function standoffReader(scene: StandoffScene): () => StandoffView | null {
  return () => {
    const run = scene.run;
    const s = scene.last;
    const env = scene.env;
    if (!run || !s || !env) return null;
    const state = run.state();
    return {
      entity: s.entityId,
      where: s.where,
      source: s.source,
      from: scene.from,
      open: state.pendingStandoff !== null,
      round: s.round,
      hold: s.hold,
      holdMax: s.holdMax,
      reach: s.reach,
      reachLabel: reachLabel(env.block, s.reach),
      wantKnown: s.wantKnown,
      intent: intentOf(s, env, 0),
      next: intentOf(s, env, 1),
      played: [...s.played],
      cards: (scene.cards?.shown ?? []).map((c) => ({ action: c.action, key: c.key, label: c.label, cost: c.cost, effect: [...c.effect], state: c.state, item: c.item })),
      sheet: standoffSceneOf(run.ctx.data, s.entityId, s.where)?.sheet ?? null,
      frame: scene.picture?.frame() ?? -1,
      lines: [...(scene.panel?.lines ?? [])],
      outcome: state.pendingStandoff === null ? (state.lesser.last?.outcome ?? null) : null,
      ended: scene.ended,
      sfx: sfxCounts(),
    };
  };
}
