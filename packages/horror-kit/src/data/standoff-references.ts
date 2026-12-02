// Standoff cross-file checks (spec standoff, Req 1.4): intents, right answers, item answers, standoff scenes and knocks.
import type { KitData } from './types.ts';

export function checkStandoffReferences(data: KitData, err: (role: 'entity' | 'items' | 'area', pointer: string, message: string) => void): void {
  const intents = new Set(Object.keys(data.standoff.intents));
  const actions = new Set(data.standoff.actions.map((a) => a.id));
  const items = new Set(data.items.items.map((i) => i.id));
  const entities = new Map(data.entity.entities.map((e) => [e.id, e]));

  data.entity.entities.forEach((entity, e) => {
    const block = entity.standoff;
    if (!block) return;
    const base = `/entities/${e}/standoff`;
    block.intents.forEach((id, i) => {
      if (!intents.has(id)) err('entity', `${base}/intents/${i}`, `unknown intent "${id}" (standoff intents: ${[...intents].join(', ')})`);
    });
    const answer = block.want.rightAnswer;
    const [head = '', tail] = answer.split(':');
    if (head === 'item') {
      if (tail === undefined || !items.has(tail)) err('entity', `${base}/want/rightAnswer`, `unknown item "${tail ?? ''}"`);
    } else if (!actions.has(head)) {
      err('entity', `${base}/want/rightAnswer`, `"${answer}" names neither a standoff action nor an item`);
    }
  });

  data.items.items.forEach((item, i) => {
    const answers = item.standoff?.answers;
    if (answers === undefined) return;
    const entity = entities.get(answers);
    if (!entity?.standoff) err('items', `/items/${i}/standoff/answers`, `"${answers}" is not an entity with a standoff block`);
    else if (entity.standoff.want.rightAnswer !== `item:${item.id}`) err('items', `/items/${i}/standoff/answers`, `"${answers}" wants "${entity.standoff.want.rightAnswer}", not item:${item.id}`);
  });

  data.area.areas.forEach((area, a) => {
    area.lesser?.forEach((id, l) => {
      const entity = entities.get(id);
      if (entity?.standoff && !entity.standoffScene) err('area', `/areas/${a}/lesser/${l}`, `lesser horror "${id}" has a standoff block but no standoffScene`);
    });
    const rooms = new Set((area.rooms ?? []).map((r) => r.id));
    area.interactables?.forEach((it, i) => {
      const at = `/areas/${a}/interactables/${i}`;
      if (it.standoff !== undefined && !entities.get(it.standoff)?.standoff) err('area', `${at}/standoff`, `"${it.standoff}" is not an entity with a standoff block`);
      if (it.knock && it.standoff === undefined) err('area', `${at}/knock`, 'a knock needs a standoff');
      if (it.knock && rooms.size > 0 && !rooms.has(it.knock.outside)) err('area', `${at}/knock/outside`, `unknown room "${it.knock.outside}"`);
    });
  });
}
