// The fight (spec combat, docs/COMBAT_AND_LOOT_DESIGN.md B): a turn-based fight between the player and one horror,
// both with body parts. Each turn the player takes a move action and a main action, then the horror resolves the
// intent it showed; the next intent is shown (it may lie when Nerve is low). The camera is one of the player's hands:
// REC films every turn and lets the player aim; DOWN frees both hands but hits a random part and films nothing.
// Pure: the run gives the environment (hands, carried items, Nerve, battery, light) and applies the result.
import { intBelow, type RngAlgorithm } from '../core/rng.ts';
import type { CombatRules, EntityCombat, WeaponData } from '../data/types.ts';

export type Stance = 'rec' | 'down';
export type FightOutcome = 'won' | 'lost' | 'fled' | 'exorcised' | 'captured';
export type FightSource = 'area' | 'van';

export const MOVES = ['none', 'advance', 'back', 'flee', 'hold', 'stance'] as const;
export type Move = (typeof MOVES)[number];
export const MAINS = ['none', 'attack', 'throw', 'light', 'shove', 'bandage', 'painkillers', 'talk', 'rewind', 'pause', 'fastForward', 'tracking', 'finish', 'exorcise', 'capture', 'wipe', 'possess', 'askIn', 'blackEyes', 'littleHands', 'unseen', 'flicker', 'hatShadow'] as const;
export type Main = (typeof MAINS)[number];
/** What a companion can do on her turn, between yours and its (riders `skill.fight.acts`; `wait` costs nothing). */
export const COMPANION_ACTS = ['wait', 'lure', 'hold', 'pull'] as const;
export type CompanionAct = (typeof COMPANION_ACTS)[number];
/** Powers a possessing spirit lends (spec finishers, possession). */
export const POWERS: readonly Main[] = ['askIn', 'blackEyes', 'littleHands', 'unseen', 'flicker', 'hatShadow'];
/** Main actions paid from the reel (B.10). */
export const SPECIALS: readonly Main[] = ['rewind', 'pause', 'fastForward', 'tracking'];

export interface PartHp {
  hp: number;
  max: number;
}

export interface FightLine {
  turn: number;
  who: 'you' | 'it';
  text: string;
  /** A roll: the chance in % and the number rolled (0-99); hit when r < chance. */
  roll: { chance: number; r: number } | null;
}

export interface OpenFight {
  entityId: string;
  where: string;
  source: FightSource;
  /** 1-based. */
  turn: number;
  /** 0 FAR, 1 NEAR, 2 CLOSE, 3 GRAPPLED. */
  band: number;
  stance: Stance;
  parts: Record<string, PartHp>;
  body: Record<string, PartHp>;
  /** The player's bleeding parts (1 HP a turn each until bandaged). */
  bleeding: string[];
  /** The horror's bleeding (knife): HP off its torso each turn. */
  horrorBleed: number;
  deckAt: number;
  reel: number;
  rewindUsed: boolean;
  /** PAUSE: the horror skips its next intent. */
  skipNext: boolean;
  /** TRACKING: its next attack misses. */
  tracking: boolean;
  /** The camera light stunned its eyes: intents that need eyes fail this turn. */
  stunned: boolean;
  /** Turns of painkillers left (a broken arm and lamed legs are ignored). */
  painkillers: number;
  /** It took the camera: no more filming in this fight. */
  cameraLost: boolean;
  filmedTurns: number;
  /** The sum of the filmed turns' values (footage B.9). */
  footage: number;
  /** Parts destroyed on camera. */
  highlights: number;
  /** Torso at or under `brokenAt`, or all four limbs gone: the finishers open. */
  broken: boolean;
  /** A horror with a `host`: a part was destroyed, so the host is lost (no CAPTURE; its strikes hit harder). */
  enraged: boolean;
  outcome: FightOutcome | null;
  /** The last intent's effect, for REWIND (the body before it, the band before it, the Nerve it took). */
  undo: { body: Record<string, number>; band: number; nerve: number } | null;
  /** CAPTURE (spec finishers C): turns filmed in a row so far (0: not capturing). */
  capture: number;
  /** POSSESS: the spirit of a cursed tape is in you: its powers, turns left, its weakness (spec finishers, possession). */
  possessed: { entityId: string; tape: string; powers: string[]; turns: number; weakness: 'light' | 'litRoom' } | null;
  /** The turn after a possession: you come back to yourself and do nothing. */
  comingBack: boolean;
  /** LITTLE HANDS: it can't move next turn. UNSEEN: with the camera down its attacks find nothing this turn. */
  pinned: boolean;
  unseen: boolean;
  /** Black goo on the lens from a hit up close (docs/UI_HAUNTING.md): aim and footage suffer until you WIPE it. */
  goo: boolean;
  /** The next intent as the viewfinder shows it (a lie is possible at low Nerve: `lied`). */
  shownNext: string;
  lied: boolean;
  /**
   * A companion's turn: the nerve pips she has spent this fight; `held`: she has hold of it (its intent this round
   * fails); `lured`: it turned to her (its intent this round fails); `sure`: your next swing can't miss.
   */
  companionSpent?: number;
  held?: boolean;
  lured?: boolean;
  sure?: boolean;
  /** A companion saw through the lie the viewfinder would have shown (it shows the truth). */
  warned?: boolean;
  /** A played tape's rule on this fight: its name, and how many of its first intents still fail. */
  rule?: string | null;
  ruleSkips?: number;
  lines: FightLine[];
}

export interface TurnInput {
  move: Move;
  main: Main;
  /** The part aimed at (REC only), or null. */
  target: string | null;
  /** The item thrown (throw), or null. */
  item: string | null;
  /** The companion's act this round (her turn comes after yours), if there is a companion. */
  companion?: CompanionAct;
}

export interface TurnEnv {
  rules: CombatRules;
  entity: EntityCombat;
  entityName: string;
  weapon: (itemId: string) => WeaponData | undefined;
  itemName: (itemId: string) => string;
  /** The items in the hands (bag `left-hand`, `right-hand`), or null. */
  hands: { left: string | null; right: string | null };
  /** Carried count of an item. */
  has: (itemId: string) => number;
  nerve: number;
  battery: number;
  lit: boolean;
  /** Spec finishers: a blank cassette in the camera (capture). */
  blankCassette?: boolean;
  /** Possession: the spirit on a cursed tape (null: not one) and how often that tape was used before. */
  spirit?: (itemId: string) => { entityId: string; name: string; powers: string[]; weakness: 'light' | 'litRoom' } | null;
  possessUses?: (itemId: string) => number;
  /** A companion in the fight (riders `skill.fight`): her name, nerve pips a fight, her acts (cost, the bands they work at), whether she reads its lies. */
  companion?: { name: string; pips: number; readsLies: boolean; acts: Partial<Record<CompanionAct, { cost: number; bands: number[] }>> } | null;
  /** A played tape's rule (entity `tapeRule`) on this fight. */
  borrowed?: { name: string; unseenDown: boolean; freeLight: boolean } | null;
}

export interface TurnResult {
  fight: OpenFight;
  rngState: number;
  /** Signed run meter changes. */
  nerve: number;
  battery: number;
  /** Items used up (thrown, bandages, painkillers). */
  used: Record<string, number>;
  /** It took the camera this turn (the run loses the cassette in it). */
  cameraGrabbed: boolean;
  /** Static change (exorcise, possession). */
  static: number;
  /** The cursed tape used to POSSESS this turn (the run counts its uses), or null. */
  possessedWith: string | null;
}

const LIMBS = ['arm_left', 'arm_right', 'legs'] as const;
export const PLAYER_PARTS = ['head', 'torso', 'arm_left', 'arm_right', 'legs'] as const;

const alive = (p: Record<string, PartHp>, id: string): boolean => (p[id]?.hp ?? 0) > 0;

/** The camera sees the fight: REC, the camera not torn away, and no spirit in you (the lens shows only static then). */
export function filming(f: OpenFight): boolean {
  return f.stance === 'rec' && !f.cameraLost && f.possessed === null;
}

export function bandName(rules: CombatRules, band: number): string {
  return rules.bands[band] ?? String(band);
}

/** A fresh fight. `body` is the player's body carried over from earlier fights tonight (null: whole). */
export function openFight(entityId: string, where: string, source: FightSource, entity: EntityCombat, rules: CombatRules, body: Record<string, number> | null, lit: boolean): OpenFight {
  const minus = lit ? (entity.litRoomMinus ?? 0) : 0;
  const parts: Record<string, PartHp> = {};
  for (const [id, hp] of Object.entries(entity.parts)) parts[id] = { hp: Math.max(1, hp - minus), max: Math.max(1, hp - minus) };
  const own: Record<string, PartHp> = {};
  for (const [id, max] of Object.entries(rules.player)) own[id] = { hp: Math.min(max, body?.[id] ?? max), max };
  const band = Math.max(0, Math.min(3, entity.start[where] ?? 1));
  return {
    entityId,
    where,
    source,
    turn: 1,
    band,
    stance: 'rec',
    parts,
    body: own,
    bleeding: [],
    horrorBleed: 0,
    deckAt: 0,
    reel: 0,
    rewindUsed: false,
    skipNext: false,
    tracking: false,
    stunned: false,
    painkillers: 0,
    cameraLost: false,
    filmedTurns: 0,
    footage: 0,
    highlights: 0,
    broken: false,
    enraged: false,
    outcome: null,
    capture: 0,
    possessed: null,
    comingBack: false,
    pinned: false,
    unseen: false,
    goo: false,
    undo: null,
    shownNext: entity.deck[0] ?? 'APPROACH',
    lied: false,
    lines: [],
  };
}

/** The horror's next intent (the true one). */
export function nextIntent(f: OpenFight, entity: EntityCombat): string {
  return entity.deck[f.deckAt % Math.max(1, entity.deck.length)] ?? 'APPROACH';
}

function armBroken(f: OpenFight): boolean {
  return f.painkillers <= 0 && (!alive(f.body, 'arm_left') || !alive(f.body, 'arm_right'));
}

function lamed(f: OpenFight): boolean {
  return f.painkillers <= 0 && !alive(f.body, 'legs');
}

/** The melee weapon the player swings now (B.4): in REC one hand holds the camera, so no two-handed weapon. */
export function swingWeapon(f: OpenFight, env: TurnEnv): { id: string | null; w: WeaponData; twoHanded: boolean } {
  const rec = f.stance === 'rec' && !f.cameraLost;
  for (const id of [env.hands.right, env.hands.left]) {
    if (id === null) continue;
    const w = env.weapon(id);
    if (!w || w.thrown) continue;
    if (w.twoHanded && (rec || armBroken(f))) continue;
    return { id, w, twoHanded: w.twoHanded === true };
  }
  return { id: null, w: env.rules.fists, twoHanded: false };
}

function inReach(w: WeaponData, band: number): boolean {
  const [from = 0, to = 3] = w.reach;
  return band >= from && band <= to;
}

/** The hit chance in % for a weapon at a part (B.5), clamped. */
export function hitChance(f: OpenFight, w: WeaponData, target: string, held: boolean, env: TurnEnv): number {
  const h = env.rules.hit;
  let c = w.hit;
  if (env.rules.smallParts.includes(target)) c -= h.smallPart;
  if (armBroken(f)) c -= h.brokenArm;
  if (env.nerve <= h.lowNerveAt) c -= h.lowNerve;
  if (held) c += h.hold;
  if (env.lit) c += h.litRoom;
  if (f.goo) c -= env.rules.goo?.hit ?? 0;
  return Math.max(h.min, Math.min(h.max, c));
}

/** The companion's pips left this fight. */
export function companionPips(f: OpenFight, env: TurnEnv): number {
  return Math.max(0, (env.companion?.pips ?? 0) - (f.companionSpent ?? 0));
}

/** Why the companion can't do `act` at `band` (the band after your move), or null. */
export function companionProblem(f: OpenFight, act: CompanionAct, band: number, env: TurnEnv): string | null {
  if (!(COMPANION_ACTS as readonly string[]).includes(act)) return `unknown companion act "${act}"`;
  if (act === 'wait') return null;
  const co = env.companion;
  if (!co) return 'no one is with you';
  const a = co.acts[act];
  if (!a) return `${co.name} can't ${act}`;
  if (!a.bands.includes(band)) return `${co.name} can't ${act} at ${bandName(env.rules, band)}`;
  if (companionPips(f, env) < a.cost) return `${co.name} has no nerve left for that`;
  return null;
}

/** Why the input can't be played now, or null. */
export function turnProblem(f: OpenFight, input: TurnInput, env: TurnEnv): string | null {
  if (f.outcome !== null) return 'the fight is over';
  if (!(MOVES as readonly string[]).includes(input.move)) return `unknown move "${input.move}"`;
  if (!(MAINS as readonly string[]).includes(input.main)) return `unknown action "${input.main}"`;
  if (input.move === 'flee' && f.band !== 0) return 'you can only flee from FAR';
  if (input.move === 'flee' && lamed(f)) return "you can't flee on lamed legs";
  if (input.move === 'stance' && f.cameraLost) return 'the camera is gone';
  const stance = input.move === 'stance' ? (f.stance === 'rec' ? 'down' : 'rec') : f.stance;
  const band = Math.max(0, Math.min(3, f.band + (input.move === 'advance' ? 1 : input.move === 'back' && f.band < 3 ? -1 : 0)));
  const m = input.main;
  if (m === 'attack') {
    const s = swingWeapon({ ...f, stance }, env);
    if (!inReach(s.w, band)) return `${s.id ? env.itemName(s.id) : 'your fists'} can't reach at ${bandName(env.rules, band)}`;
    if (input.target !== null && !alive(f.parts, input.target)) return `the ${input.target} is gone`;
  }
  if (m === 'throw') {
    if (input.item === null) return 'choose what to throw';
    const w = env.weapon(input.item);
    if (!w?.thrown) return `${env.itemName(input.item)} can't be thrown`;
    if (env.has(input.item) < 1) return `no ${env.itemName(input.item)} left`;
    if (!inReach(w, band)) return `${env.itemName(input.item)} can't reach at ${bandName(env.rules, band)}`;
  }
  if (m === 'light' && !env.borrowed?.freeLight && env.battery < env.rules.light.battery) return 'the battery is too low for the light';
  const why = companionProblem(f, input.companion ?? 'wait', band, env);
  if (why !== null) return why;
  if (m === 'shove' && (stance !== 'down' || band < 2)) return 'shove needs the camera down, at CLOSE or GRAPPLED';
  if (m === 'bandage' && env.has('bandage') < 1) return 'no bandage';
  if (m === 'bandage' && f.bleeding.length === 0) return 'nothing is bleeding';
  if (m === 'painkillers' && env.has('painkillers') < 1) return 'no painkillers';
  if (SPECIALS.includes(m)) {
    const cost = env.rules.reel.costs[m] ?? 99;
    if (f.reel < cost) return `the reel needs ${cost} for ${m}`;
    if (m === 'rewind' && (f.rewindUsed || f.undo === null)) return f.rewindUsed ? 'rewind works once a fight' : 'nothing to rewind yet';
  }
  if ((m === 'finish' || m === 'exorcise' || m === 'capture') && !f.broken) return 'it is not broken yet';
  const fin = env.rules.finishers;
  if (m === 'exorcise' && !(fin?.exorciseItems ?? []).some((i) => env.has(i) > 0)) return 'exorcise needs salt or fire';
  if (f.comingBack && (input.move !== 'none' || m !== 'none')) return 'you are still coming back to yourself';
  if (m === 'wipe' && !f.goo) return 'the lens is clean';
  if (m === 'possess') {
    if (f.possessed !== null) return 'something is already in you';
    if (input.item === null || !env.spirit?.(input.item)) return 'choose a cursed tape';
    if (env.has(input.item) < 1) return `no ${env.itemName(input.item)}`;
  }
  if (POWERS.includes(m) && !(f.possessed?.powers ?? []).includes(m)) return `${m} is not yours to use`;
  if (m === 'unseen' && stance !== 'down') return 'UNSEEN needs the camera down';
  if (m === 'capture') {
    if (f.enraged) return `${env.entity.host?.name ?? 'it'} is lost: it can't be put on tape now`;
    if (f.possessed !== null) return "the camera can't see while something is in you";
    if (!env.entity.cursedTape) return 'it can not be put on tape';
    if (stance !== 'rec' || f.cameraLost) return 'capture needs the camera up (REC)';
    if (!env.blankCassette) return 'capture needs a blank cassette in the camera';
  }

  if (input.target !== null && !(input.target in f.parts)) return `no part "${input.target}"`;
  return null;
}

interface Ctx {
  f: OpenFight;
  env: TurnEnv;
  rng: RngAlgorithm;
  state: number;
  nerve: number;
  battery: number;
  used: Record<string, number>;
  grabbed: boolean;
  filmedHit: boolean;
  destroyedOnCamera: boolean;
  talked: boolean;
  defended: boolean;
  staticChange: number;
  possessedWith: string | null;
  /** The band when the round began (out of its grip this round: its GRAB closes on nothing). */
  startBand: number;
}

function roll(c: Ctx, n: number): number {
  const s = intBelow(c.rng, c.state, n);
  c.state = s.state;
  return s.value;
}

function say(c: Ctx, who: 'you' | 'it', text: string, r: { chance: number; r: number } | null = null): void {
  c.f.lines.push({ turn: c.f.turn, who, text, roll: r });
}

/** A part chosen at random by size among the parts left (B.4 DOWN, B.7 STRIKE). */
function randomPart(c: Ctx, parts: Record<string, PartHp>): string | null {
  const w = c.env.rules.partWeights;
  const live = Object.keys(parts).filter((id) => alive(parts, id));
  const total = live.reduce((n, id) => n + (w[id] ?? 1), 0);
  if (total <= 0) return null;
  let r = roll(c, total);
  for (const id of live) {
    r -= w[id] ?? 1;
    if (r < 0) return id;
  }
  return live.at(-1) ?? null;
}

function hurtHorror(c: Ctx, part: string, dmg: number, why: string): void {
  const p = c.f.parts[part];
  if (!p || p.hp <= 0) return;
  p.hp = Math.max(0, p.hp - dmg);
  const filmed = filming(c.f);
  say(c, 'you', `${why}: ${part.replace('_', ' ')} -${dmg} (${p.hp}/${p.max})`);
  if (filmed) c.filmedHit = true;
  if (p.hp === 0) {
    say(c, 'you', `the ${part.replace('_', ' ')} is gone${filmed ? ' (on camera)' : ''}`);
    if (filmed) c.destroyedOnCamera = true;
    // A host can't be saved once any part of her is destroyed: the horror takes her over (ENRAGED).
    const host = c.env.entity.host;
    if (host && !c.f.enraged && part !== 'torso') {
      c.f.enraged = true;
      c.f.capture = 0;
      say(c, 'it', `ENRAGED: ${host.name} is lost; ${c.env.entityName} has all of her now`);
    }
  }
}

function strikeAt(c: Ctx, w: WeaponData, name: string, twoHanded: boolean, target: string | null, held: boolean): void {
  const { f, env } = c;
  const rec = filming(f);
  // A horror with aimOnlyFilmed has parts only while you film (B.6).
  if (env.entity.aimOnlyFilmed && !rec) {
    say(c, 'you', `${name}: it isn't there when you don't look`);
    return;
  }
  const part = rec && target !== null && alive(f.parts, target) ? target : randomPart(c, f.parts);
  if (part === null) return;
  const sure = f.sure === true;
  f.sure = false;
  const chance = sure ? 100 : hitChance(f, w, part, held, env);
  const r = roll(c, 100);
  if (r >= chance) {
    say(c, 'you', `${name} at the ${part.replace('_', ' ')}: miss`, { chance, r });
    return;
  }
  let dmg = twoHanded && w.damageTwoHanded !== undefined ? w.damageTwoHanded : w.damage;
  if (w.lightShy && env.entity.lightShy) dmg *= w.lightShy;
  if (w.salt && env.entity.saltWeak) dmg *= w.salt;
  f.lines.push({ turn: f.turn, who: 'you', text: `${name} at the ${part.replace('_', ' ')}: hit`, roll: { chance, r } });
  hurtHorror(c, part, dmg, name);
  if (w.bleed) f.horrorBleed += w.bleed;
}

function checkHorror(c: Ctx): void {
  const { f, env } = c;
  if (f.outcome !== null) return;
  if (!alive(f.parts, 'torso')) {
    f.outcome = 'won';
    say(c, 'you', `${env.entityName} goes down and stays down`);
    return;
  }
  const limbsGone = LIMBS.every((l) => !(l in f.parts) || !alive(f.parts, l));
  const broken = (f.parts['torso']?.hp ?? 0) <= env.rules.brokenAt || limbsGone;
  if (broken && !f.broken) {
    f.broken = true;
    say(c, 'you', `${env.entityName} is broken`);
  }
}

function hurtPlayer(c: Ctx, part: string, dmg: number, why: string): void {
  const p = c.f.body[part];
  if (!p || p.hp <= 0) return;
  p.hp = Math.max(0, p.hp - dmg);
  if (!c.f.bleeding.includes(part)) c.f.bleeding.push(part);
  say(c, 'it', `${why}: your ${part.replace('_', ' ')} -${dmg} (${p.hp}/${p.max})`);
}

function main(c: Ctx, input: TurnInput, held: boolean): void {
  const { f, env } = c;
  switch (input.main) {
    case 'attack': {
      const s = swingWeapon(f, env);
      strikeAt(c, s.w, s.id ? env.itemName(s.id) : 'fists', s.twoHanded, input.target, held);
      return;
    }
    case 'throw': {
      const id = input.item as string;
      const w = env.weapon(id) as WeaponData;
      c.used[id] = (c.used[id] ?? 0) + 1;
      if (f.possessed?.weakness === 'light' && w.lightShy) hurtPlayer(c, 'torso', env.rules.possession?.weaknessDamage ?? 1, 'the flare burns what is in you');
      strikeAt(c, w, `thrown ${env.itemName(id)}`, false, input.target, held);
      return;
    }
    case 'light': {
      if (!env.borrowed?.freeLight) c.battery -= env.rules.light.battery;
      if (f.possessed?.weakness === 'light') hurtPlayer(c, 'torso', env.rules.possession?.weaknessDamage ?? 1, 'the light burns what is in you');
      if (env.entity.lightShy && alive(f.parts, 'head')) {
        f.stunned = true;
        say(c, 'you', 'the light: its eyes burn (stunned)');
      } else say(c, 'you', 'the light');
      if (env.entity.lightHurts) {
        const part = alive(f.parts, 'torso') ? 'torso' : (randomPart(c, f.parts) ?? 'torso');
        hurtHorror(c, part, env.rules.light.hurts, 'the light');
      }
      return;
    }
    case 'shove':
      f.band = Math.max(0, f.band - 1);
      c.defended = true;
      say(c, 'you', `shove: ${bandName(env.rules, f.band)}`);
      return;
    case 'bandage':
      c.used['bandage'] = (c.used['bandage'] ?? 0) + 1;
      say(c, 'you', `bandage: ${f.bleeding.join(', ').replace(/_/g, ' ')} stop bleeding`);
      f.bleeding = [];
      return;
    case 'painkillers':
      c.used['painkillers'] = (c.used['painkillers'] ?? 0) + 1;
      f.painkillers = env.rules.painkillerTurns;
      say(c, 'you', `painkillers: ${f.painkillers} turns`);
      return;
    case 'talk':
      c.talked = true;
      say(c, 'you', 'you talk to it');
      return;
    case 'rewind':
    case 'pause':
    case 'fastForward':
    case 'tracking': {
      f.reel -= env.rules.reel.costs[input.main] ?? 0;
      if (input.main === 'rewind' && f.undo) {
        for (const [id, hp] of Object.entries(f.undo.body)) if (f.body[id]) (f.body[id] as PartHp).hp = hp;
        f.band = f.undo.band;
        c.nerve += f.undo.nerve;
        f.rewindUsed = true;
        f.undo = null;
        say(c, 'you', 'REWIND: its last move never happened');
      } else if (input.main === 'pause') {
        f.skipNext = true;
        say(c, 'you', 'PAUSE: it freezes');
      } else if (input.main === 'tracking') {
        f.tracking = true;
        say(c, 'you', 'TRACKING: it loses you in the noise');
      } else if (input.main === 'fastForward') {
        say(c, 'you', 'FAST-FWD');
        const s = swingWeapon(f, env);
        if (inReach(s.w, f.band)) strikeAt(c, s.w, s.id ? env.itemName(s.id) : 'fists', s.twoHanded, input.target, false);
      }
      return;
    }
    case 'finish':
      f.parts['torso'] = { hp: 0, max: f.parts['torso']?.max ?? 1 };
      say(c, 'you', `you finish ${env.entityName}`);
      return;
    case 'exorcise': {
      const fin = env.rules.finishers;
      const id = (fin?.exorciseItems ?? []).find((i) => env.has(i) > 0) ?? '';
      if ((fin?.consumes ?? []).includes(id)) c.used[id] = (c.used[id] ?? 0) + 1;
      c.staticChange += fin?.exorciseStatic ?? 0;
      f.outcome = 'exorcised';
      say(c, 'you', `EXORCISE with the ${env.itemName(id)}: ${env.entityName} is gone`);
      return;
    }
    case 'capture':
      f.capture = Math.max(1, f.capture + 1);
      say(c, 'you', `SP REC: capture ${f.capture}/${env.rules.finishers?.captureTurns ?? 3}`);
      if (f.capture >= (env.rules.finishers?.captureTurns ?? 3)) {
        f.outcome = 'captured';
        say(c, 'you', `${env.entityName} is on the tape`);
      }
      return;
    case 'wipe':
      f.goo = false;
      say(c, 'you', 'you wipe the lens');
      return;
    case 'possess': {
      const P = env.rules.possession;
      const spirit = env.spirit?.(input.item ?? '');
      if (!P || !spirit) return;
      const uses = env.possessUses?.(input.item ?? '') ?? 0;
      const min = Math.min(P.maxTurns, P.minTurns + uses * P.escalate);
      const turns = min + roll(c, P.maxTurns - min + 1);
      f.possessed = { entityId: spirit.entityId, tape: input.item ?? '', powers: spirit.powers, turns, weakness: spirit.weakness };
      c.possessedWith = input.item;
      f.capture = 0;
      say(c, 'you', `POSSESSED: ${spirit.name} is in you (${turns} turns)`);
      return;
    }
    case 'askIn':
      f.skipNext = true;
      say(c, 'you', '"CAN I COME IN?" it has to answer');
      return;
    case 'blackEyes':
      f.tracking = true;
      say(c, 'you', 'BLACK EYES: you stare back; its next attack misses');
      return;
    case 'littleHands':
      f.band = Math.min(3, f.band + 1);
      f.pinned = true;
      say(c, 'you', `LITTLE HANDS: you pull it close (${bandName(env.rules, f.band)}); it can't move`);
      return;
    case 'unseen':
      f.unseen = true;
      say(c, 'you', 'UNSEEN: with the camera down, there is nothing there to find');
      return;
    case 'flicker':
      f.band = input.move === 'back' ? Math.max(0, f.band - 2) : Math.min(3, f.band + 2);
      say(c, 'you', `FLICKER: ${bandName(env.rules, f.band)}`);
      return;
    case 'hatShadow': {
      const part = input.target !== null && alive(f.parts, input.target) ? input.target : randomPart(c, f.parts);
      if (part) hurtHorror(c, part, env.rules.possession?.shadowDamage ?? 3, "HAT'S SHADOW");
      return;
    }
    case 'none':
      return;
  }
}

/** The companion's turn, after yours and before its: LURE brings it a band closer and spends its move on her; HOLD
 * pins it (its move fails, your next swing can't miss; off you if it had you); PULL drags you back a band (free of
 * its grip, no roll). Each costs her pips. */
function companionTurn(c: Ctx, act: CompanionAct): void {
  const { f, env } = c;
  const co = env.companion;
  if (!co || act === 'wait') return;
  f.companionSpent = (f.companionSpent ?? 0) + (co.acts[act]?.cost ?? 0);
  switch (act) {
    case 'lure':
      f.band = Math.min(3, f.band + 1);
      f.lured = true;
      say(c, 'you', `${co.name} lures it: ${bandName(env.rules, f.band)}`);
      return;
    case 'hold':
      if (f.band === 3) {
        f.band = 2;
        say(c, 'you', `${co.name} drags it off you (${bandName(env.rules, f.band)})`);
      }
      f.held = true;
      f.sure = true;
      say(c, 'you', `${co.name} holds it: your next swing can't miss`);
      return;
    case 'pull':
      f.band = Math.max(0, f.band - 1);
      c.defended = true;
      say(c, 'you', `${co.name} pulls you back: ${bandName(env.rules, f.band)}`);
      return;
  }
}

function intent(c: Ctx): void {
  const { f, env } = c;
  const e = env.entity;
  const id = nextIntent(f, e);
  f.deckAt++;
  const filmed = filming(f);
  const before = { body: Object.fromEntries(Object.entries(f.body).map(([k, v]) => [k, v.hp])), band: f.band, nerve: 0 };
  if (f.skipNext) {
    f.skipNext = false;
    say(c, 'it', `${id}: paused`);
    return;
  }
  if (f.held) {
    f.held = false;
    say(c, 'it', `${id}: ${env.companion?.name ?? 'someone'} has hold of it`);
    return;
  }
  if (f.lured) {
    f.lured = false;
    say(c, 'it', `${id}: it turns to ${env.companion?.name ?? 'someone'}`);
    return;
  }
  if ((f.ruleSkips ?? 0) > 0) {
    f.ruleSkips = (f.ruleSkips ?? 0) - 1;
    say(c, 'it', `${id}: ${f.rule ?? 'the tape'}`);
    return;
  }
  // A played tape's rule: with the camera down, nothing it does finds you.
  if (env.borrowed?.unseenDown && f.stance === 'down') f.unseen = true;
  if (f.stunned && env.rules.eyeIntents.includes(id)) {
    say(c, 'it', `${id}: it can't see you`);
    return;
  }
  const arms = ['arm_left', 'arm_right'].filter((a) => alive(f.parts, a)).length;
  const approach = (why: string): void => {
    if (f.pinned) return say(c, 'it', `${why}: little hands hold it where it is`);
    if (!alive(f.parts, 'legs')) return say(c, 'it', `${why}: it can't walk`);
    if (e.advancesUnfilmed && filmed) return say(c, 'it', `${why}: it can't move while you film it`);
    if (f.band >= 3) return say(c, 'it', `${why}: it is already on you`);
    f.band++;
    say(c, 'it', `${why}: ${bandName(env.rules, f.band)}`);
  };
  const attackMisses = (what: string): boolean => {
    if (f.unseen) {
      say(c, 'it', `${what}: it can't find you`);
      return true;
    }
    if (f.tracking) {
      f.tracking = false;
      say(c, 'it', `${what}: it lost you (tracking)`);
      return true;
    }
    if (!alive(f.parts, 'head')) {
      const r = roll(c, 100);
      if (r < env.rules.headlessMiss) {
        say(c, 'it', `${what}: blind, it misses`, { chance: env.rules.headlessMiss, r });
        return true;
      }
    }
    return false;
  };
  switch (id) {
    case 'APPROACH':
      approach('APPROACH');
      break;
    case 'VANISH':
      if (filmed) say(c, 'it', 'VANISH: it stays in the frame');
      else {
        f.band = Math.min(3, f.band + 1);
        say(c, 'it', `VANISH: it is closer when you look again (${bandName(env.rules, f.band)})`);
      }
      break;
    case 'STRIKE':
      if (arms === 0) say(c, 'it', 'STRIKE: no arms left');
      else if (f.band < 2) approach('STRIKE (too far)');
      else if (!attackMisses('STRIKE')) {
        const part = randomPart(c, f.body);
        // While it is being captured it struggles at reduced force (C).
        const base = f.enraged ? Math.round(env.rules.strike * (env.entity.host?.enrage.strike ?? 1)) : env.rules.strike;
        const dmg = f.capture > 0 ? Math.max(1, Math.floor(base * (env.rules.finishers?.captureDamage ?? 1))) : base;
        if (part) hurtPlayer(c, part, dmg, 'STRIKE');
        // Up close its black goo splatters the lens (only a filming camera cares).
        if (env.rules.goo && !f.cameraLost && !f.goo) {
          f.goo = true;
          say(c, 'it', 'black goo on the lens');
        }
      }
      break;
    case 'GRAB':
      if (arms < 2) say(c, 'it', 'GRAB: it has no hands for it');
      else if (f.band < 2) approach('GRAB (too far)');
      else if (f.band === 2) {
        // Pulled out of its grip this round (a companion's PULL): its hands close on nothing.
        if (c.defended && c.startBand === 3) say(c, 'it', 'GRAB: you pull away');
        else if (!attackMisses('GRAB')) {
          f.band = 3;
          say(c, 'it', 'GRAB: GRAPPLED');
        }
      } else if (c.defended) say(c, 'it', 'GRAB: you pull away');
      else if (!f.cameraLost && !attackMisses('GRAB')) {
        f.cameraLost = true;
        f.stance = 'down';
        c.grabbed = true;
        say(c, 'it', 'GRAB: it tears the camera out of your hand');
      }
      break;
    case 'STARE': {
      if (f.unseen) {
        say(c, 'it', "STARE: it can't find you");
        break;
      }
      if (!alive(f.parts, 'head')) {
        say(c, 'it', 'STARE: it has no eyes left');
        break;
      }
      const n = filmed ? 2 : 1;
      c.nerve -= n;
      before.nerve = n;
      say(c, 'it', `STARE: Nerve -${n}${filmed ? ' (through the lens)' : ''}`);
      break;
    }
    case 'ASK':
      if (c.talked) say(c, 'it', '"CAN I COME IN?" you answer it');
      else {
        c.nerve -= 1;
        before.nerve = 1;
        say(c, 'it', '"CAN I COME IN?" Nerve -1');
      }
      break;
    default:
      say(c, 'it', `${id}: nothing`);
  }
  f.undo = before;
}

/** One turn: the player's move and main action, the horror's intent, bleeding, footage, the next intent shown. */
export function resolveTurn(fight: OpenFight, input: TurnInput, env: TurnEnv, rng: RngAlgorithm, rngState: number): TurnResult {
  const f: OpenFight = JSON.parse(JSON.stringify(fight)) as OpenFight;
  const c: Ctx = { f, env, rng, state: rngState, nerve: 0, battery: 0, used: {}, grabbed: false, filmedHit: false, destroyedOnCamera: false, talked: false, defended: false, staticChange: 0, possessedWith: null, startBand: fight.band };
  f.stunned = false;
  f.pinned = false;
  f.unseen = false;
  let held = false;
  let mainInput = input;
  if (f.comingBack) {
    f.comingBack = false;
    say(c, 'you', 'you come back to yourself');
  }
  // Move action (B.3). Lamed legs: moving takes the whole turn.
  switch (input.move) {
    case 'advance':
      f.band = Math.min(3, f.band + 1);
      say(c, 'you', `ADVANCE: ${bandName(env.rules, f.band)}`);
      break;
    case 'back':
      if (f.band === 3) {
        const r = roll(c, 100);
        if (r < env.rules.grappleEscape) {
          f.band = 2;
          c.defended = true;
          say(c, 'you', 'BACK OFF: you tear free (CLOSE)', { chance: env.rules.grappleEscape, r });
        } else say(c, 'you', 'BACK OFF: it holds on', { chance: env.rules.grappleEscape, r });
      } else {
        f.band = Math.max(0, f.band - 1);
        c.defended = true;
        say(c, 'you', `BACK OFF: ${bandName(env.rules, f.band)}`);
      }
      break;
    case 'flee':
      f.outcome = 'fled';
      say(c, 'you', 'you run');
      break;
    case 'hold':
      held = true;
      say(c, 'you', 'HOLD: steady');
      break;
    case 'stance':
      f.stance = f.stance === 'rec' ? 'down' : 'rec';
      say(c, 'you', f.stance === 'rec' ? 'camera UP (REC)' : 'camera DOWN');
      break;
    case 'none':
      break;
  }
  if ((input.move === 'advance' || input.move === 'back') && lamed(f) && input.main !== 'none') {
    say(c, 'you', 'your legs: the move takes the whole turn');
    mainInput = { ...input, main: 'none' };
  }
  if (f.outcome === null) main(c, mainInput, held);
  // The companion's turn (after yours, before its).
  if (f.outcome === null && input.companion) companionTurn(c, input.companion);
  // CAPTURE needs unbroken filmed turns: anything else breaks it.
  if (f.capture > 0 && f.outcome === null && (mainInput.main !== 'capture' || f.stance !== 'rec' || f.cameraLost)) {
    f.capture = 0;
    say(c, 'you', 'the capture breaks');
  }
  // The horror's bleeding.
  if (f.outcome === null && f.horrorBleed > 0 && alive(f.parts, 'torso')) hurtHorror(c, 'torso', f.horrorBleed, 'bleeding');
  checkHorror(c);
  if (f.outcome === null) intent(c);
  // The player's bleeding and painkillers.
  for (const part of [...f.bleeding]) {
    const p = f.body[part];
    if (!p || p.hp <= 0) continue;
    p.hp = Math.max(0, p.hp - env.rules.bleed);
    say(c, 'it', `bleeding: your ${part.replace('_', ' ')} -${env.rules.bleed} (${p.hp}/${p.max})`);
  }
  if (f.painkillers > 0) f.painkillers--;
  // Possession (spec finishers): Nerve and Static every turn (more each use of the tape), its weakness, then it leaves.
  const P = env.rules.possession;
  if (f.possessed && P && f.outcome === null) {
    const uses = env.possessUses?.(f.possessed.tape) ?? 0;
    c.nerve += P.nerve;
    c.staticChange += P.static + uses * P.escalate;
    if (f.possessed.weakness === 'litRoom' && env.lit) hurtPlayer(c, 'torso', P.weaknessDamage, 'the lit room burns what is in you');
    f.possessed.turns--;
    if (f.possessed.turns <= 0) {
      say(c, 'you', 'it leaves you');
      f.possessed = null;
      f.comingBack = true;
    }
  }
  // Footage (B.9) and the reel (B.10): a filmed turn is worth its band; a part destroyed on camera doubles it.
  const filmed = filming(f);
  if (filmed) {
    let v = env.rules.footage.bands[f.band] ?? 0;
    if (c.destroyedOnCamera) {
      v *= env.rules.footage.destroyed;
      f.highlights++;
    }
    if (armBroken(f)) v *= env.rules.footage.brokenArm;
    if (f.goo) v *= env.rules.goo?.footage ?? 1;
    f.footage = Math.round((f.footage + v) * 100) / 100;
    f.filmedTurns++;
    if (c.filmedHit) f.reel = Math.min(env.rules.reel.max, f.reel + 1);
  }
  // Collapse (B.8): head or torso gone, or Nerve gone.
  if (f.outcome === null && (!alive(f.body, 'head') || !alive(f.body, 'torso') || env.nerve + c.nerve <= 0)) {
    f.outcome = 'lost';
    say(c, 'you', 'you collapse');
  }
  // The next intent as shown: at low Nerve it may lie (B.8).
  const truth = nextIntent(f, env.entity);
  f.lied = false;
  f.shownNext = truth;
  f.warned = false;
  if (f.outcome === null && env.nerve + c.nerve <= env.rules.hit.lowNerveAt) {
    const r = roll(c, 2);
    if (r === 0) {
      const deck = env.entity.deck;
      const other = deck[roll(c, deck.length)] ?? truth;
      if (other !== truth && env.companion?.readsLies) {
        f.warned = true;
        say(c, 'you', `${env.companion.name}: "it's lying. it's going to ${truth}"`);
      } else if (other !== truth) {
        f.shownNext = other;
        f.lied = true;
      }
    }
  }
  f.turn++;
  return { fight: f, rngState: c.state, nerve: c.nerve, battery: c.battery, used: c.used, cameraGrabbed: c.grabbed, static: c.staticChange, possessedWith: c.possessedWith };
}
