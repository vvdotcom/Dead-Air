// Commands of the house (spec home-base): buy a room, buy an upgrade, move the kept house in, answer the door.
import { buyHomeUpgrade, buyRoom, homeOf, moveIn } from '../home/home.ts';
import { openFightIn } from './fight.ts';
import type { Handlers } from './handler.ts';

export const homeHandlers: Handlers = {
  buyRoom: (state, cmd, ctx, log) => buyRoom(state, cmd.id, ctx, log),
  buyHomeUpgrade: (state, cmd, ctx, log) => buyHomeUpgrade(state, cmd.id, ctx, log),
  moveIn: (state, cmd, ctx, log) => moveIn(state, cmd.rooms, cmd.upgrades, ctx, log),

  /** Open the door to the horror knocking at dusk: a fight at home (Req 7.2). */
  answerDoor(state, _cmd, ctx, log) {
    const knock = homeOf(state, ctx.data)?.knock ?? null;
    if (knock === null) return 'nothing is at the door';
    return openFightIn(state, knock, 'home', 'area', ctx, log);
  },
};
