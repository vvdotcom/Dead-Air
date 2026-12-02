// The fight placeholder over the current phase (spec combat; the game's Fight scene is the real screen): the horror's
// parts, your body, the log, and two shortcuts the playtest needs: RUN (camera down, back off to FAR, flee: nothing
// filmed) and LEAVE once it is over. Every step is a kit Command.
import type { Command } from 'horror-kit';
import { actionButton, h, kv, section } from '../shell/dom.ts';
import { simplePanel, title } from './simple.ts';

export const fightPanel = simplePanel('fight', 'fight', (ctx, state) => {
  const f = state.fight;
  if (!f) return [];
  const name = ctx.data.entity.entities.find((e) => e.id === f.entityId)?.name ?? f.entityId;
  const parts = kv(Object.entries(f.parts).map(([id, p]) => [id, `${p.hp}/${p.max}`] as [string, string]));
  const body = kv(Object.entries(f.body).map(([id, p]) => [id, `${p.hp}/${p.max}`] as [string, string]));
  const run = h('button', { type: 'button', 'data-testid': 'fight-run', disabled: f.outcome !== null }, 'RUN (camera down, back off, flee)');
  run.addEventListener('click', () => {
    for (let i = 0; i < 12; i++) {
      const now = ctx.getState().fight;
      if (!now || now.outcome !== null) break;
      const cmd: Command = now.stance === 'rec' ? { type: 'fightTurn', move: 'stance', main: 'none' } : now.band === 0 ? { type: 'fightTurn', move: 'flee', main: 'none' } : { type: 'fightTurn', move: 'back', main: 'none' };
      if (!ctx.dispatch(cmd).accepted) break;
    }
  });
  return [
    title(`Fight: ${name}`, `${f.where} · band ${f.band} · ${f.stance}${f.broken ? ' · BROKEN' : ''}${f.enraged ? ' · ENRAGED' : ''}${f.outcome ? ` · ${f.outcome}` : ''}`),
    section('it', parts),
    section('you', body),
    section('log', ...f.lines.slice(-6).map((l) => h('div', { class: 'dim' }, `${l.who === 'it' ? 'it: ' : ''}${l.text}`))),
    run,
    actionButton(ctx, 'Leave the fight', { type: 'leaveFight' }, { testId: 'fight-leave' }),
  ];
});
