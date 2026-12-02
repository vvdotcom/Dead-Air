// Park: near, mid or far, with the walk time each costs.
import { callArea } from 'horror-kit';
import { formatGameSeconds } from '../shell/cost-label.ts';
import { actionButton, h, section } from '../shell/dom.ts';
import { simplePanel, title } from './simple.ts';

export const parkPanel = simplePanel('park', 'park-stub', (ctx, state) => {
  const area = callArea(state, ctx.data);
  const rate = ctx.data.game.clock.gameSecondsPerRealSecond;
  const spots = (area?.parking ?? []).map((p) =>
    h(
      'div',
      { class: 'row' },
      actionButton(ctx, `Park ${p.id}`, { type: 'park', spotId: p.id }, { testId: `park-${p.id}` }),
      h(
        'span',
        { class: 'dim' },
        `walk ${p.walkSeconds} s real = ${formatGameSeconds(p.walkSeconds * rate)} game · van visits: ${p.vanVisits ?? 'none'} · spotlight: ${p.spotlight ?? 'nothing'}`,
      ),
    ),
  );
  return [title('Park', area?.name), section('parking spots (your exit is wherever the van is)', ...spots)];
});
