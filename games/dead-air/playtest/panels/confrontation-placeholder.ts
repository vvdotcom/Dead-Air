// Confrontation placeholder: spec viewfinder-shot replaces it with the real-time shot.
import { callArea, entityById } from 'horror-kit';
import { actionButton, h, kv, section } from '../shell/dom.ts';
import { placeholder, simplePanel, title } from './simple.ts';

export const confrontationPanel = simplePanel('confrontation', 'confrontation-placeholder', (ctx, state) => {
  const area = callArea(state, ctx.data);
  const main = area?.main ? entityById(ctx.data, area.main) : undefined;
  const g = ctx.data.game;
  const econ = ctx.data.economy;
  const banish = main?.shot?.banish;
  const minutes = main?.shot ? Math.round((main.shot.durationSeconds / 60) * 100) / 100 : 0;
  const prices = econ.buyers
    .filter((b) => b.flat.main !== undefined)
    .map((b) => `${b.id} $${b.flat.main} (Static +${econ.staticOnSell.mainFilmIt * b.staticMultiplier})`)
    .join(', ');
  const banishStatic = banish?.static ?? g.confrontation.banishDefault.static;
  const banishText = `Static ${banishStatic}${banish?.conscience !== undefined ? ` · Conscience +${banish.conscience}` : ''} · ${banish?.clip ? `clip "${banish.clip}"` : 'no clip'} · area done`;
  return [
    title('Confrontation', area?.name),
    placeholder('confrontation placeholder (replaced by spec `viewfinder-shot`); the shot costs no battery or tape here'),
    section('the main horror', kv([
      ['entity', main ? `${main.name} (${main.id})` : null],
      ['banish action', banish?.action ?? null],
      ['stronger', state.flags.stronger.join(', ') || 'none'],
    ])),
    section(
      'how it ends',
      h(
        'div',
        { class: 'row' },
        actionButton(ctx, 'Film it', { type: 'resolveConfrontation', choice: 'film' }, { testId: 'film-it' }),
        h('span', { class: 'dim' }, `main clip ${minutes} min · sells ${prices} · entity stronger · area done`),
      ),
      h(
        'div',
        { class: 'row' },
        actionButton(ctx, 'Banish', { type: 'resolveConfrontation', choice: 'banish' }, { testId: 'banish' }),
        h('span', { class: 'dim' }, banishText),
      ),
      h(
        'div',
        { class: 'row' },
        actionButton(ctx, 'Escape', { type: 'resolveConfrontation', choice: 'escape' }, { testId: 'escape' }),
        h('span', { class: 'dim' }, `Static +${g.confrontation.escape.static} · area lost · clips kept`),
      ),
      h('p', { class: 'dim' }, 'Each ends with the walk back to the van.'),
    ),
  ];
});
