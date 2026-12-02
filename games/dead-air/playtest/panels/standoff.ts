// The standoff panel (spec standoff, Req 9.1): the open standoff over the current phase. Every card is a kit plan with
// its preview cost; the texts are the kit's, from game.json standoff.labels, so they match the game's Standoff scene.
import {
  cardText,
  entityById,
  handOf,
  intentText,
  parseSpriteManifest,
  reachLabel,
  roundLineText,
  sheetOf,
  standoffEnv,
  standoffFrame,
  walletOf,
  type StandoffWords,
} from 'horror-kit';
import anims from '../../assets/sprites/anims.json';
import { assetUrls } from '../../src/assets/asset-urls.ts';
import { actionButton, h, kv, section } from '../shell/dom.ts';
import { selectField, simplePanel, title } from './simple.ts';

const sprites = parseSpriteManifest(anims, 'assets/sprites/anims.json');

// Panel-local choice: the item the ITEM card shows (not a tuning number).
const input = { item: null as string | null };

export const standoffPanel = simplePanel('standoff', 'standoff', (ctx, state, refresh) => {
  const s = state.pendingStandoff;
  const env = s ? standoffEnv(ctx.data, s.entityId) : null;
  const words = ctx.data.game.standoff?.labels as StandoffWords | undefined;
  if (!s || !env || !words) return [];
  const entity = entityById(ctx.data, s.entityId);
  const scene = entity?.standoffScenes?.[s.where] ?? entity?.standoffScene;
  const w = walletOf(state, ctx.data);
  const itemName = (id: string): string => ctx.data.items.items.find((i) => i.id === id)?.name ?? id;
  const hand = handOf(s, env, w, input.item);
  const frames = scene ? sheetOf(sprites, scene.sheet).frames : 1;
  const frame = standoffFrame(s, frames);
  const intent = intentText(s, env, words);
  const last = env.block.reach[env.block.reach.length - 1] ?? '';

  const cards = hand.map((card) => {
    const t = cardText(card, s, env, w, words, itemName);
    const cmd = card.item !== null ? { type: 'standoffAct' as const, action: card.action.id, item: card.item } : { type: 'standoffAct' as const, action: card.action.id };
    return h(
      'div',
      { class: `standoff-card${t.dim ? ' dim' : ''}`, 'data-card': card.action.id },
      actionButton(ctx, `${t.key} ${t.label} · ${t.cost}`, cmd, { testId: `standoff-card-${card.action.id}` }),
      h('div', { class: 'standoff-effect' }, t.effect.join(' / ')),
      t.state ? h('div', { class: 'standoff-state' }, t.state) : null,
      card.items.length > 1
        ? selectField('item', card.item ?? '', card.items.map((id) => [id, itemName(id)]), (v) => ((input.item = v), refresh()), 'standoff-item')
        : null,
    );
  });

  return [
    title(words.title, `${entity?.name ?? s.entityId} · ${s.where} (${s.source}) · ${words.round.replace('{n}', String(s.round))}`),
    section(
      'the picture',
      scene ? h('img', { class: 'standoff-picture', src: assetUrls.url(`standoff/${scene.image}`), alt: scene.note ?? scene.image, width: scene.size[0] / 2, height: scene.size[1] / 2 }) : null,
      h('div', { class: 'dim', 'data-testid': 'standoff-frame' }, `frame ${frame} of ${scene?.sheet ?? '-'} (${frames} frames)`),
    ),
    section(
      'the lesser horror',
      kv([
        [words.wants, s.wantKnown ? env.block.want.text : words.wantUnknown],
        [words.hold, `${s.hold} / ${s.holdMax} (${words.holdHint})`],
        [words.reach, `${reachLabel(env.block, s.reach)} (${s.reach} of ${s.reachMax} steps; ${words.reachHint.replace('{last}', last)})`],
        ['shy of', Object.entries(env.block.shy ?? {}).filter(([, v]) => v).map(([k]) => k).join(', ') || null],
      ]),
    ),
    section(
      words.next,
      h('div', { 'data-testid': 'standoff-intent' }, h('strong', {}, intent.name), intent.line ? ` ${intent.line}` : '', h('div', {}, intent.effect), h('div', { class: 'dim' }, intent.then)),
    ),
    section(
      `${words.actions} · ${words.perRound.replace('{n}', String(env.rules.actionsPerRound))} · ${s.played.length} played`,
      h('div', { class: 'standoff-cards' }, ...cards),
      h('div', { class: 'row' }, actionButton(ctx, words.endRound, { type: 'standoffEndRound' }, { testId: 'standoff-end-round' })),
    ),
    section(words.log, h('ol', { class: 'standoff-log', 'data-testid': 'standoff-log' }, ...s.lines.map((l) => h('li', {}, roundLineText(l, env, words, itemName))))),
    section(
      'debug: force an outcome',
      h(
        'div',
        { class: 'row' },
        ...Object.entries(ctx.data.standoff.outcomes).map(([key, text]) => actionButton(ctx, key, { type: 'standoffOutcome', outcome: key }, { costText: text, testId: `standoff-${key}` })),
      ),
    ),
  ];
});
