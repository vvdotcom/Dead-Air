// Drive on the highway: road event cards with exact odds, then arrive and pay for the drive (Req 9.2).
import { callArea, describeOption } from 'horror-kit';
import { actionButton, h, kv, section } from '../shell/dom.ts';
import { outcomeText } from './outcome-text.ts';
import { simplePanel, title } from './simple.ts';

export const drivePanel = simplePanel('drive', 'drive', (ctx, state) => {
  const area = callArea(state, ctx.data);
  const drive = state.drive;
  const cards = (drive?.eventIds ?? []).map((id) => {
    const event = ctx.data.events.roadEvents.find((e) => e.id === id);
    if (!event) return h('div', { class: 'card' }, `unknown event ${id}`);
    const resolved = drive?.resolved[id];
    const options = event.options.map((option, index) => {
      const view = describeOption(event, index, state, ctx.data);
      const odds = view?.odds ?? option.odds;
      const text = `${odds}% · success: ${outcomeText(option.success)} · fail: ${outcomeText(option.fail)}${option.riderReaction ? ` · ${Object.keys(option.riderReaction).join(', ')} leaves` : ''}`;
      const chosen = resolved?.index === index;
      if (resolved) {
        return h('div', { class: chosen ? 'chosen' : 'dim' }, `${chosen ? '▶ ' : ''}${option.label} · ${text}${chosen ? ` · ${resolved.success ? 'SUCCESS' : 'FAIL'}` : ''}`);
      }
      return actionButton(ctx, option.label, { type: 'chooseOption', eventId: id, index }, { costText: text, testId: `option-${id}-${index}` });
    });
    return h(
      'section',
      { class: 'card event', 'data-event': id, 'data-resolved': resolved ? 'true' : null },
      h('h2', {}, event.title),
      h('p', {}, event.text),
      event.omen ? h('p', { class: 'omen' }, `omen: ${event.omen}`) : null,
      h('div', { class: 'options' }, ...options),
    );
  });
  const cut = drive?.driveMinutesCut ?? 0;
  return [
    title('Drive', area ? `to ${area.name}` : undefined),
    section('the drive', kv([
      ['call', area?.call ? `${area.call.code} ${area.call.text}` : null],
      ['one way', area?.drive ? `${area.drive.minutes} game min${cut > 0 ? ` (-${cut} cut tonight)` : ''} · ${area.drive.miles} mi · gas ${area.drive.miles} × ${ctx.data.game.meters.gas.drivePerMile} gal/mi` : null],
      ['omen tonight', state.flags.omen],
    ])),
    ...(cards.length > 0 ? cards : [h('p', { class: 'dim' }, 'a quiet road: no events drawn')]),
    actionButton(ctx, 'Arrive', { type: 'arrive' }, { testId: 'arrive' }),
  ];
});
