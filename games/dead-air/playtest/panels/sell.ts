// Sell by the deadlines: the clip table, the highway option, each buyer's deadline, then dawn.
import { actionButton, h, section } from '../shell/dom.ts';
import { clipsSection } from './clips.ts';
import { simplePanel, title } from './simple.ts';

export const sellPanel = simplePanel('sell', 'sell', (ctx, state) => [
  title('Sell', `night ${state.night}`),
  section(
    'buyers',
    ...ctx.data.economy.buyers.map((b) =>
      h('div', { class: 'row' }, b.name, h('span', { class: 'dim' }, `deadline ${b.deadline} · Static ×${b.staticMultiplier}${b.priceDrops ? ' · prices drop after ' + ctx.data.game.clock.priceDropFrom : ''}`)),
    ),
  ),
  clipsSection(ctx, state),
  actionButton(ctx, 'Go to dawn', { type: 'goToDawn' }, { testId: 'go-to-dawn' }),
]);
