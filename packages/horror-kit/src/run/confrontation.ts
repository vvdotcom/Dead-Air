// Confrontation placeholder: Film it, Banish or Escape with the results from data (Req 9.10–9.14, D8, D25).
// The real-time shot itself is spec viewfinder-shot; this charges no battery or tape for it.
import { srcOf } from '../core/log.ts';
import { tidy } from '../meters/bounds.ts';
import { changeMeter } from '../meters/meters.ts';
import { addClip } from '../economy/clips.ts';
import { sellLive } from '../economy/sales.ts';
import { enterPhase } from './entry.ts';
import type { Handlers } from './handler.ts';
import { callArea, entityById } from './lookup.ts';
import { walkParking } from './walk.ts';

export const confrontationHandlers: Handlers = {
  resolveConfrontation(state, cmd, ctx, log) {
    const area = callArea(state, ctx.data);
    if (!area) return 'no call area';
    const entity = area.main ? entityById(ctx.data, area.main) : undefined;
    if (!entity?.shot) return `${area.name} has no main horror with a shot`;
    const ei = ctx.data.entity.entities.indexOf(entity);
    const g = ctx.data.game;

    if (cmd.choice === 'film') {
      const minutes = tidy(entity.shot.durationSeconds / 60);
      const clip = addClip(state, { category: 'main', minutes, entityId: entity.id, exposure: 0, cassetteId: state.activeCassette, areaId: area.id, night: state.night });
      state.areas[area.id] = 'done';
      if (!state.flags.stronger.includes(entity.id)) state.flags.stronger.push(entity.id);
      log('info', `filmed it: ${clip.id}, ${minutes} min main clip of ${entity.name}; ${area.name} is done; ${entity.id} is stronger`, { clip: clip.id, minutes, area: area.id }, [
        srcOf('entity', 'entities', ei, 'shot', 'durationSeconds'),
      ]);
      sellLive(state, clip, ctx, log);
    } else if (cmd.choice === 'banish') {
      if (!state.chainComplete) return 'Banish needs the full puzzle chain';
      const banish = entity.shot.banish;
      const own = banish?.static;
      const staticSrc = own !== undefined ? srcOf('entity', 'entities', ei, 'shot', 'banish', 'static') : srcOf('game', 'confrontation', 'banishDefault', 'static');
      changeMeter(state, 'static', own ?? g.confrontation.banishDefault.static, [staticSrc], `banish ${entity.id}`, ctx, log);
      if (banish?.conscience !== undefined) {
        changeMeter(state, 'conscience', banish.conscience, [srcOf('entity', 'entities', ei, 'shot', 'banish', 'conscience')], `banish ${entity.id}`, ctx, log);
      }
      const clipName = banish?.clip ?? null;
      if (clipName !== null) {
        const clip = addClip(state, { category: 'banish', minutes: 0, entityId: entity.id, exposure: 0, cassetteId: state.activeCassette, areaId: area.id, night: state.night });
        log('info', `banish clip ${clip.id}: "${clipName}"`, { clip: clip.id }, [srcOf('entity', 'entities', ei, 'shot', 'banish', 'clip')]);
        sellLive(state, clip, ctx, log);
      }
      state.banishes += 1;
      state.areas[area.id] = 'done';
      log('info', `banished ${entity.name}: ${area.name} is done (banishes ${state.banishes})`, { area: area.id, banishes: state.banishes });
    } else {
      changeMeter(state, 'static', g.confrontation.escape.static, [srcOf('game', 'confrontation', 'escape', 'static')], 'escape', ctx, log);
      state.areas[area.id] = 'lost';
      log('info', `escaped: ${area.name} is lost; earlier clips are kept`, { area: area.id });
    }

    walkParking(state, 'back to the van', ctx, log);
    if (state.halt === null) enterPhase(state, 'van', ctx, log);
    return null;
  },
};
