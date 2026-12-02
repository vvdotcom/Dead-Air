// A fixture mutation for fights (spec combat): the game's combat rules, the Shade (main) with filmed-only rules and
// the Drifter (lesser, has a standoff) with a light-shy one's, a knife and salt as weapons. Built on the bag fixture.
import type { CombatRules, KitData } from '../data/types.ts';
import { withBag } from './bag.ts';

export const RULES: CombatRules = {
  bands: ['FAR', 'NEAR', 'CLOSE', 'GRAPPLED'],
  fists: { hit: 70, damage: 1, reach: [2, 3] },
  hit: { smallPart: 10, brokenArm: 15, lowNerve: 10, lowNerveAt: 3, hold: 10, litRoom: 15, min: 5, max: 95 },
  smallParts: ['head', 'arm_left', 'arm_right'],
  partWeights: { head: 1, torso: 4, arm_left: 2, arm_right: 2, legs: 3 },
  light: { battery: 10, hurts: 1 },
  grappleEscape: 50,
  player: { head: 3, torso: 8, arm_left: 3, arm_right: 3, legs: 4 },
  strike: 2,
  bleed: 1,
  headlessMiss: 50,
  eyeIntents: ['STARE', 'GRAB'],
  footage: { bands: [0.5, 1, 0.7, 0.3], destroyed: 2, brokenArm: 0.5, secondsPerTurn: 8 },
  reel: { max: 4, costs: { rewind: 4, pause: 3, fastForward: 2, tracking: 1 } },
  painkillerTurns: 3,
  brokenAt: 2,
  goo: { hit: 10, footage: 0.5 },
  possession: { minTurns: 2, maxTurns: 5, nerve: -1, static: 3, escalate: 1, weaknessDamage: 1, shadowDamage: 3 },
  finishers: { exorciseItems: ['salt', 'flare', 'lighter'], consumes: ['salt', 'flare'], exorciseStatic: -10, captureTurns: 3, captureDamage: 0.5, leakPerNight: 2, price: 40000, sellTo: 'The Eye' },
};

export function withFight(d: KitData): void {
  withBag(d);
  // What a fight uses comes off the belt (spec inventory-loot Req 1.6): arrivals go there first in fight tests.
  d.items.bag!.fill = ['belt', 'pocket', 'pack'];
  d.game.combat = RULES;
  const shade = d.entity.entities.find((e) => e.id === 'shade')!;
  shade.combat = { portrait: 'shade', parts: { head: 4, torso: 10, arm_left: 3, arm_right: 3, legs: 4 }, deck: ['STARE', 'APPROACH', 'VANISH', 'GRAB', 'STRIKE'], aimOnlyFilmed: true, advancesUnfilmed: true, saltWeak: true, lightHurts: true, litRoomMinus: 1, start: { 'dark-end': 0 }, backgrounds: {}, cursedTape: 'tape-shade', possession: { powers: ['unseen', 'flicker', 'hatShadow'], weakness: 'litRoom' } };
  const drifter = d.entity.entities.find((e) => e.id === 'drifter')!;
  drifter.combat = { portrait: 'drifter', parts: { head: 3, torso: 6, arm_left: 2, arm_right: 2, legs: 3 }, deck: ['ASK', 'APPROACH', 'STARE', 'GRAB', 'STRIKE'], lightShy: true, saltWeak: true, start: { door: 1, van: 2 }, backgrounds: {}, cursedTape: 'tape-drifter', possession: { powers: ['askIn', 'blackEyes', 'littleHands'], weakness: 'light' } };
  for (const i of d.items.items) {
    if (i.id === 'knife') i.weapon = { hit: 75, damage: 2, bleed: 1, reach: [2, 3] };
    if (i.id === 'crowbar') i.weapon = { hit: 65, damage: 3, damageTwoHanded: 4, reach: [1, 2], twoHanded: true };
    if (i.id === 'flare') i.weapon = { hit: 60, damage: 2, reach: [0, 1], thrown: true, lightShy: 2 };
  }
  d.items.items.push({ id: 'bandage', name: 'Bandage', slots: [1, 1], icon: 'aid', weight: 0.1 }, { id: 'tape-drifter', name: 'Cursed tape: the Drifter', slots: [1, 2], icon: 'tape', weight: 1.5 }, { id: 'tape-shade', name: 'Cursed tape: the Shade', slots: [1, 2], icon: 'tape', weight: 1.5 });
}
