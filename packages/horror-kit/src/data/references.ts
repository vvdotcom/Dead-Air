// Cross-file reference checks that schemas can't express (ids that must exist in another file).
import { checkStandoffReferences } from './standoff-references.ts';
import type { Area, DataError, Entity, KitData, Role, Room } from './types.ts';

const STANDOFF_OUTCOME = /^standoff:([a-z0-9-]+)@([a-z0-9-]+)$/;

export function checkReferences(data: KitData, fileOf: (role: Role) => string): DataError[] {
  const errors: DataError[] = [];
  const err = (role: Role, pointer: string, message: string): void => {
    errors.push({ file: fileOf(role), pointer, message });
  };
  const entities = new Map(data.entity.entities.map((e) => [e.id, e]));
  const riders = new Set(data.riders.riders.map((r) => r.id));
  const items = new Set(data.items.items.map((i) => i.id));

  data.area.areas.forEach((area, a) => {
    if (area.main !== undefined && !entities.has(area.main)) err('area', `/areas/${a}/main`, `unknown entity "${area.main}"`);
    area.lesser?.forEach((id, l) => {
      if (!entities.has(id)) err('area', `/areas/${a}/lesser/${l}`, `unknown entity "${id}"`);
    });
    if (area.omen !== undefined && !entities.has(area.omen)) err('area', `/areas/${a}/omen`, `unknown entity "${area.omen}"`);
    checkRooms(area, a, (pointer, message) => err('area', pointer, message), items, entities);
  });

  data.events.roadEvents.forEach((event, e) => {
    if (event.omen !== undefined && !entities.has(event.omen)) err('events', `/roadEvents/${e}/omen`, `unknown entity "${event.omen}"`);
    event.options.forEach((option, o) => {
      const base = `/roadEvents/${e}/options/${o}`;
      const req = option.requires;
      if (req?.startsWith('rider:') && !riders.has(req.slice(6))) err('events', `${base}/requires`, `unknown rider "${req.slice(6)}"`);
      if (req?.startsWith('item:') && !items.has(req.slice(5))) err('events', `${base}/requires`, `unknown item "${req.slice(5)}"`);
      for (const rider of Object.keys(option.riderReaction ?? {})) {
        if (!riders.has(rider)) err('events', `${base}/riderReaction/${rider}`, `unknown rider "${rider}"`);
      }
      for (const key of ['success', 'fail'] as const) {
        const outcome = option[key];
        if (typeof outcome !== 'string') continue;
        const m = STANDOFF_OUTCOME.exec(outcome);
        if (!m) continue;
        const entity = entities.get(m[1] ?? '');
        if (!entity) err('events', `${base}/${key}`, `unknown entity "${m[1]}"`);
        else if (!entity.standoff) err('events', `${base}/${key}`, `entity "${entity.id}" has no standoff block`);
      }
    });
  });

  checkStandoffReferences(data, err);

  // A horror's host (spec combat host) is a rider freed from it, and that rider names the horror back.
  data.entity.entities.forEach((e, i) => {
    const host = e.combat?.host;
    if (!host) return;
    const rider = data.riders.riders.find((r) => r.id === host.rider);
    if (!rider) err('entity', `/entities/${i}/combat/host/rider`, `unknown rider "${host.rider}"`);
    else if (rider.recruitedFrom !== e.id) err('riders', `/riders/${data.riders.riders.indexOf(rider)}/recruitedFrom`, `"${rider.id}" is the host of "${e.id}": recruitedFrom must be "${e.id}"`);
    if (!e.combat?.cursedTape) err('entity', `/entities/${i}/combat/cursedTape`, 'a host is freed by a capture: the horror needs a cursedTape');
  });
  data.riders.riders.forEach((r, i) => {
    if (r.recruitedFrom === undefined) return;
    if (entities.get(r.recruitedFrom)?.combat?.host?.rider !== r.id) err('riders', `/riders/${i}/recruitedFrom`, `entity "${r.recruitedFrom}" has no combat.host with rider "${r.id}"`);
  });

  // Containers and loot (spec inventory-loot Req 4.1, 9.2): a search names a loot table, a table names items.
  const tables = data.items.loot?.tables ?? {};
  data.area.areas.forEach((area, a) => {
    area.interactables?.forEach((it, i) => {
      const search = it['search'] as { table?: unknown } | undefined;
      if (search && typeof search.table === 'string' && !(search.table in tables)) {
        err('area', `/areas/${a}/interactables/${i}/search/table`, `unknown loot table "${search.table}"`);
      }
    });
  });
  for (const [id, table] of Object.entries(tables)) {
    table.fixed?.forEach((item, f) => {
      if (!items.has(item)) err('items', `/loot/tables/${id}/fixed/${f}`, `unknown item "${item}"`);
    });
    table.entries.forEach((entry, e) => {
      if (entry.item !== null && !items.has(entry.item)) err('items', `/loot/tables/${id}/entries/${e}/item`, `unknown item "${entry.item}"`);
    });
  }

  // The house (spec home-base): items given at dusk exist; the horror at the door exists and can be fought at home.
  data.home?.rooms.forEach((room, r) => {
    room.upgrades.forEach((up, u) => {
      for (const item of Object.keys(up.effect.giveAtDusk ?? {})) {
        if (!items.has(item)) err('home', `/rooms/${r}/upgrades/${u}/effect/giveAtDusk`, `unknown item "${item}"`);
      }
    });
  });
  const knock = data.home?.knock;
  if (knock) {
    const e = entities.get(knock.entity);
    if (!e) err('home', '/knock/entity', `unknown entity "${knock.entity}"`);
    else if (e.combat?.start['home'] === undefined) err('home', '/knock/entity', `entity "${knock.entity}" has no combat.start.home`);
  }
  const homeIds = new Set<string>();
  for (const id of (data.home?.rooms ?? []).flatMap((r) => [r.id, ...r.upgrades.map((u) => u.id)])) {
    if (homeIds.has(id)) err('home', '/rooms', `duplicate id "${id}"`);
    homeIds.add(id);
  }

  const live = data.economy.buyers.filter((b) => b.liveFeed === true);
  if (live.length > 1) err('economy', '/buyers', `at most one buyer may have liveFeed (found ${live.map((b) => b.id).join(', ')})`);

  const fallbacks = data.endings.endings.filter((e) => e.fallback === true);
  if (fallbacks.length !== 1) err('endings', '/endings', `exactly one ending must have fallback: true (found ${fallbacks.length})`);

  return errors;
}

/** A room can be walked when it has a rect or a walk span, and a floor. */
export function isWalkable(room: Room): boolean {
  return (Array.isArray(room.rect) || Array.isArray(room.walk)) && typeof room.floor === 'number';
}

/** Rooms, exits, entry, placements and pickups of one area (spec exploration, Req 1.5). */
function checkRooms(area: Area, a: number, err: (pointer: string, message: string) => void, items: ReadonlySet<string>, entities: ReadonlyMap<string, Entity>): void {
  const rooms = area.rooms ?? [];
  const byId = new Map(rooms.map((r) => [r.id, r]));
  rooms.forEach((room, r) => {
    const base = `/areas/${a}/rooms/${r}`;
    if ((Array.isArray(room.rect) || Array.isArray(room.walk)) && typeof room.floor !== 'number') err(`${base}/floor`, `room "${room.id}" has a rect or walk span but no floor`);
    const walkable = isWalkable(room);
    room.exits.forEach((exit, e) => {
      const at = `${base}/exits/${e}`;
      if (exit.kind === 'van') return;
      const target = exit.to === undefined ? undefined : byId.get(exit.to);
      if (!target) {
        err(`${at}/to`, `unknown room "${exit.to ?? ''}"`);
        return;
      }
      if (!target.exits.some((back) => back.to === room.id)) err(at, `room "${target.id}" has no exit back to "${room.id}"`);
      if (exit.kind !== undefined && walkable && exit.x === undefined) err(at, `a ${exit.kind} exit of a walkable room needs x`);
      if (exit.kind !== undefined && walkable && isWalkable(target) && exit.landing === undefined) err(at, `a ${exit.kind} exit into a walkable room needs landing`);
      // A locked exit's key (spec farmhouse-v2 D10): an item, and only on an exit that is locked.
      if (exit.key !== undefined && !items.has(exit.key)) err(`${at}/key`, `unknown item "${exit.key}"`);
      if (exit.key !== undefined && exit.requires === undefined) err(`${at}/key`, 'a key needs requires (the lock it opens)');
    });
  });
  if (area.entry && !byId.has(area.entry.room)) err(`/areas/${a}/entry/room`, `unknown room "${area.entry.room}"`);
  area.placements?.forEach((p, i) => {
    const entity = entities.get(p.entity);
    if (!entity) err(`/areas/${a}/placements/${i}/entity`, `unknown entity "${p.entity}"`);
    else if (!entity.figure) err(`/areas/${a}/placements/${i}/entity`, `entity "${p.entity}" has no figure`);
    if (!byId.has(p.room)) err(`/areas/${a}/placements/${i}/room`, `unknown room "${p.room}"`);
  });
  area.interactables?.forEach((it, i) => {
    if (typeof it['pickup'] === 'string' && !items.has(it['pickup'])) err(`/areas/${a}/interactables/${i}/pickup`, `unknown item "${it['pickup']}"`);
    // A hide spot is in a room the player can walk (spec farmhouse-v2 Req 9.1).
    const hideRoom = typeof it['room'] === 'string' ? byId.get(it['room']) : undefined;
    if (it['hide'] === true && (!hideRoom || !isWalkable(hideRoom))) err(`/areas/${a}/interactables/${i}/hide`, `hide spot "${it.id}" is not in a walkable room`);
    if (rooms.length > 0 && typeof it['room'] === 'string' && !byId.has(it['room'])) err(`/areas/${a}/interactables/${i}/room`, `unknown room "${it['room']}"`);
  });
}
