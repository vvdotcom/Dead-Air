// Standoff texts (spec standoff, Req 7.1, design D19): card, intent and round-line strings built from the words in
// data (`StandoffWords`), so the game's scene and the playtest panel show the same text.
import type { StandoffWords } from '../data/standoff-types.ts';
import type { Card } from './hand.ts';
import { followStart, reachLabel } from './open.ts';
import { intentOf } from './round.ts';
import type { OpenStandoff, Plan, RoundLine, StandoffDelta, StandoffEnv, Wallet } from './types.ts';

/** Replaces `{key}` with its value. */
export function fill(template: string, vars: Readonly<Record<string, string | number>>): string {
  return template.replace(/\{([a-zA-Z]+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

export function signed(n: number): string {
  return n > 0 ? `+${n}` : String(n);
}

const METER_LINES = ['nerve', 'exposure', 'static', 'patience'] as const;

/** The changes of a delta as words, Hold and Reach first ("HOLD -1", "EXPOSURE +1"). */
export function deltaWords(d: StandoffDelta, words: StandoffWords): string[] {
  const out: string[] = [];
  if (d.hold) out.push(fill(words.effect.hold, { n: signed(d.hold) }));
  if (d.reach) out.push(fill(words.effect.reach, { n: signed(d.reach) }));
  for (const k of METER_LINES) if (d[k]) out.push(fill(words.effect[k], { n: signed(d[k]) }));
  return out;
}

/** What a plan does, in words: the right answer and a backfire get their own words. */
export function planWords(plan: Plan, env: StandoffEnv, words: StandoffWords): string[] {
  const out: string[] = [];
  const e = plan.effect;
  if (plan.flags.revealWant) out.push(words.effect.reveal);
  if (plan.flags.answersAsk) out.push(words.effect.answer);
  if (plan.note === 'right-answer') out.push(fill(words.effect.right, { n: signed(e.hold) }), ...deltaWords({ ...e, hold: 0 }, words));
  else if (plan.note === 'backfire') out.push(fill(words.effect.caught, { n: signed(e.reach) }), ...deltaWords({ ...e, reach: 0 }, words));
  else out.push(...deltaWords(e, words));
  if (plan.flags.actsTwice) out.push(words.effect.twice);
  if (plan.flags.skipIntent) out.push(words.effect.skip);
  if (plan.ends === 'following') out.push(words.effect.follow, fill(words.effect.nextStart, { n: signed(followStart(env.rules)) }));
  return out;
}

/** The data's conditional lines of an action ("HOLD -1 IF SHY"), shown dimmed when it does nothing to this horror. */
function conditionalWords(card: Card, words: StandoffWords): string[] {
  const e = card.action.effect;
  if (typeof e !== 'object') return [];
  const out: string[] = [];
  if (e.holdIfShy) out.push(fill(words.effect.ifShy, { effect: fill(words.effect.hold, { n: signed(e.holdIfShy) }) }));
  if (e.reachIfShy) out.push(fill(words.effect.ifShy, { effect: fill(words.effect.reach, { n: signed(e.reachIfShy) }) }));
  return out;
}

export interface CardText {
  key: string;
  label: string;
  cost: string;
  effect: string[];
  /** PLAYED, NO EFFECT, NO RULE YET or the refusal; null when it can be played. */
  state: string | null;
  /** The card does nothing now (its lines are the data's conditions). */
  dim: boolean;
}

export function cardText(card: Card, s: OpenStandoff, env: StandoffEnv, w: Wallet, words: StandoffWords, itemName: (id: string) => string): CardText {
  const { action, plan } = card;
  const c = plan.cost;
  const cost: string[] = [];
  if (c.tapeMinutes) cost.push(fill(words.cost.tapeMinutes, { n: -c.tapeMinutes }));
  if (c.battery) cost.push(fill(words.cost.battery, { n: -c.battery }));
  if (c.nerve) cost.push(fill(words.cost.nerve, { n: -c.nerve }));
  if (c.items) cost.push(fill(words.cost.item, { n: -c.items }));
  if (action.cost.patience !== undefined) cost.push(fill(words.cost.patience, { left: w.rider?.patience ?? 0, max: w.rider?.max ?? 0 }));
  if (cost.length === 0) cost.push(action.limit ? words.cost.oncePerNight : plan.ends === 'following' ? words.effect.ends : words.cost.free);
  const label = card.item !== null ? itemName(card.item).toUpperCase() : action.label;
  const played = s.played.includes(action.id);
  const dim = plan.note === 'no-effect';
  const effect = dim ? conditionalWords(card, words) : planWords(plan, env, words);
  const state = played ? words.played : plan.note === 'no-rule' ? words.noRule : plan.refused ?? (dim ? words.noEffect : null);
  return { key: action.key, label, cost: cost.join(' '), effect, state, dim };
}

export interface IntentText {
  /** The intent id (ASK, APPROACH, ...). */
  name: string;
  /** The entity's line for it, if any. */
  line: string | null;
  /** What it does, conditions included. */
  effect: string;
  /** THEN: the next intent. */
  then: string;
}

/** The intent box (Req 8.5): this round's intent, what it does, the entity's line, and the next one. */
export function intentText(s: OpenStandoff, env: StandoffEnv, words: StandoffWords): IntentText {
  const name = intentOf(s, env, 0);
  const rule = env.rules.intents[name] ?? {};
  const parts: string[] = [];
  if (rule.reach) parts.push(fill(words.effect.reach, { n: signed(rule.reach) }));
  if (rule.hold) parts.push(fill(words.effect.hold, { n: signed(rule.hold) }));
  const meter = (m: { nerve?: number; exposure?: number }): string =>
    [m.nerve ? fill(words.effect.nerve, { n: signed(m.nerve) }) : '', m.exposure ? fill(words.effect.static, { n: signed(m.exposure * env.exposureToStatic) }) : ''].filter(Boolean).join(', ');
  if (rule.ifUnanswered) parts.push(fill(words.effect.ifUnanswered, { effect: meter(rule.ifUnanswered) }));
  if (rule.ifFilming) parts.push(fill(words.effect.ifFilming, { effect: meter(rule.ifFilming) }));
  if (rule.riderPatience) parts.push(fill(words.effect.patience, { n: signed(rule.riderPatience) }));
  return { name, line: env.block.lines?.[name] ?? null, effect: parts.join(', '), then: fill(words.then, { intent: intentOf(s, env, 1) }) };
}

/** A round line as concept 07 writes it: "R2 YOU: FILM - HOLD -1, EXPOSURE +1", "R1 KIDS: APPROACH - STEPS > PORCH". */
export function roundLineText(line: RoundLine, env: StandoffEnv, words: StandoffWords, itemName: (id: string) => string): string {
  const rider = line.rider === null ? null : env.riders.find((r) => r.id === line.rider);
  const actor = line.actor === 'you' ? words.you : line.actor === 'entity' ? env.block.short : (rider?.name.split(' ')[0] ?? line.rider ?? '').toUpperCase();
  const action = env.rules.actions.find((a) => a.id === line.what);
  // The ride-along speaks their line in place of the action (concept 07's log).
  const what =
    line.actor === 'entity' ? line.what : line.actor === 'rider' && rider ? rider.line.toUpperCase() : line.item !== null ? itemName(line.item).toUpperCase() : (action?.label ?? line.what);
  const parts: string[] = [];
  if (line.note === 'reveal') parts.push(words.effect.reveal);
  if (line.note === 'skipped') parts.push(words.effect.skip);
  if (line.note === 'right-answer') parts.push(fill(words.effect.right, { n: signed(line.delta.hold) }));
  else if (line.delta.hold) parts.push(fill(words.effect.hold, { n: signed(line.delta.hold) }));
  if (line.from !== line.to) parts.push(`${reachLabel(env.block, line.from)} > ${reachLabel(env.block, line.to)}`);
  for (const k of METER_LINES) if (line.delta[k]) parts.push(fill(words.effect[k], { n: signed(line.delta[k]) }));
  if (line.what === followAction(env) && line.actor === 'you') parts.push(words.effect.follow);
  if (parts.length === 0) parts.push(env.block.lines?.[line.what] ?? words.noEffect);
  return `R${line.round} ${actor}: ${what} - ${parts.join(', ')}`;
}

function followAction(env: StandoffEnv): string | null {
  return env.rules.actions.find((a) => typeof a.effect === 'object' && a.effect.end === 'following')?.id ?? null;
}
