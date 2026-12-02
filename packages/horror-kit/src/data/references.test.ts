import { describe, expect, it } from 'vitest';
import { checkReferences, isWalkable } from './references.ts';
import { fixtureData } from '../__fixtures__/kit-data.ts';
import type { KitData } from './types.ts';
import { withBag } from '../__fixtures__/bag.ts';

const fileOf = (role: string): string => `${role}.json`;
const check = (mutate: (d: KitData) => void) => {
  const data = fixtureData();
  mutate(data);
  return checkReferences(data, fileOf);
};

describe('checkReferences', () => {
  it('passes the fixture', () => {
    expect(checkReferences(fixtureData(), fileOf)).toEqual([]);
  });

  it('flags an unknown main or lesser entity', () => {
    expect(check((d) => (d.area.areas[0]!.main = 'nobody'))).toContainEqual({
      file: 'area.json',
      pointer: '/areas/0/main',
      message: 'unknown entity "nobody"',
    });
    expect(check((d) => (d.area.areas[0]!.lesser = ['nobody']))[0]?.pointer).toBe('/areas/0/lesser/0');
  });

  it('flags unknown riders and items in requirements and reactions', () => {
    expect(check((d) => (d.events.roadEvents[1]!.options[1]!.requires = 'rider:nobody'))[0]?.message).toBe('unknown rider "nobody"');
    expect(check((d) => (d.events.roadEvents[2]!.options[2]!.requires = 'item:nothing'))[0]?.message).toBe('unknown item "nothing"');
    expect(check((d) => (d.events.roadEvents[1]!.options[2]!.riderReaction = { nobody: 'leaves' }))[0]?.pointer).toBe(
      '/roadEvents/1/options/2/riderReaction/nobody',
    );
  });

  it('flags a standoff outcome without a standoff block', () => {
    expect(check((d) => (d.events.roadEvents[1]!.options[0]!.success = 'standoff:shade@van'))[0]?.message).toBe(
      'entity "shade" has no standoff block',
    );
  });

  it('checks standoffs: intents, right answers, item answers, scenes and knocks (spec standoff, Req 1.4)', () => {
    const drifter = (d: KitData) => d.entity.entities.find((e) => e.id === 'drifter')!;
    expect(check((d) => (drifter(d).standoff!.intents = ['DANCE']))[0]).toMatchObject({ pointer: '/entities/2/standoff/intents/0', message: expect.stringContaining('unknown intent "DANCE"') });
    expect(check((d) => (drifter(d).standoff!.want.rightAnswer = 'item:caviar'))[0]?.message).toBe('unknown item "caviar"');
    expect(check((d) => (drifter(d).standoff!.want.rightAnswer = 'sing:a-song'))[0]?.message).toBe('"sing:a-song" names neither a standoff action nor an item');
    // The map answers the drifter, so the drifter's want must stay item:map for the rest of these.
    expect(check((d) => (drifter(d).standoff!.want.rightAnswer = 'film:close'))[0]?.message).toBe('"drifter" wants "film:close", not item:map');
    expect(check((d) => (d.items.items[3]!.standoff = { answers: 'shade' }))[0]?.message).toBe('"shade" is not an entity with a standoff block');
    expect(check((d) => (d.items.items[0]!.standoff = { answers: 'drifter' }))[0]?.message).toBe('"drifter" wants "item:map", not item:coffee');
    expect(check((d) => (d.items.items[5]!.standoff = { answers: 'nobody' }))[0]?.message).toBe('"nobody" is not an entity with a standoff block');
    expect(check((d) => delete drifter(d).standoffScene)[0]?.message).toBe('lesser horror "drifter" has a standoff block but no standoffScene');
    const door = (d: KitData) => d.area.areas[0]!.interactables![0]!;
    expect(check((d) => (door(d).standoff = 'shade'))[0]?.message).toBe('"shade" is not an entity with a standoff block');
    expect(check((d) => (door(d).knock = { outside: 'yard', sfx: 'k', caption: 'K' }))[0]?.message).toBe('a knock needs a standoff');
    expect(check((d) => Object.assign(door(d), { standoff: 'drifter', knock: { outside: 'roof', sfx: 'k', caption: 'K' } }))[0]?.message).toBe('unknown room "roof"');
    expect(check((d) => Object.assign(door(d), { standoff: 'drifter', knock: { outside: 'yard', sfx: 'k', caption: 'K' } }))).toEqual([]);
  });

  it('flags an unknown omen', () => {
    expect(check((d) => (d.events.roadEvents[1]!.omen = 'nobody'))[0]?.pointer).toBe('/roadEvents/1/omen');
  });

  it('allows at most one live-feed buyer', () => {
    expect(check((d) => (d.economy.buyers[1]!.liveFeed = true))[0]?.file).toBe('economy.json');
  });

  it('checks rooms: exit targets, exits back, x and landing, entry, placements, pickups', () => {
    const rooms = (d: KitData) => d.area.areas[0]!.rooms!;
    expect(check((d) => (rooms(d)[0]!.exits[0]!.to = 'nowhere'))[0]).toMatchObject({ pointer: '/areas/0/rooms/0/exits/0/to', message: 'unknown room "nowhere"' });
    expect(check((d) => (rooms(d)[2]!.exits = []))[0]?.message).toBe('room "cellar" has no exit back to "yard"');
    expect(check((d) => delete rooms(d)[0]!.exits[1]!.x)[0]?.message).toBe('a stairs exit of a walkable room needs x');
    expect(check((d) => delete rooms(d)[0]!.exits[1]!.landing)[0]?.message).toBe('a stairs exit into a walkable room needs landing');
    expect(check((d) => delete rooms(d)[0]!.floor)[0]?.message).toBe('room "yard" has a rect or walk span but no floor');
    expect(check((d) => (d.area.areas[0]!.entry!.room = 'roof'))[0]?.pointer).toBe('/areas/0/entry/room');
    expect(check((d) => (d.area.areas[0]!.placements![0]!.entity = 'drifter'))[0]?.message).toBe('entity "drifter" has no figure');
    expect(check((d) => (d.area.areas[0]!.placements![0]!.room = 'roof'))[0]?.message).toBe('unknown room "roof"');
    expect(check((d) => (d.area.areas[0]!.interactables![6]!['pickup'] = 'caviar'))[0]?.message).toBe('unknown item "caviar"');
    expect(check((d) => (d.area.areas[0]!.interactables![0]!['room'] = 'roof'))[0]?.pointer).toBe('/areas/0/interactables/0/room');
  });

  it('a room with neither rect nor walk span is not walkable, and its exits need no x', () => {
    expect(isWalkable(fixtureData().area.areas[0]!.rooms![4]!)).toBe(false);
    expect(isWalkable(fixtureData().area.areas[0]!.rooms![3]!)).toBe(true);
  });

  it('needs exactly one fallback ending', () => {
    expect(check((d) => (d.endings.endings = d.endings.endings.filter((e) => !e.fallback)))[0]?.message).toContain('found 0');
  });
});

describe('containers and loot (spec inventory-loot task 10)', () => {
  it('the fixture with a bag and its loot passes', () => {
    expect(check(withBag)).toEqual([]);
  });
  it('flags a search whose loot table is missing', () => {
    const errors = check((d) => {
      withBag(d);
      const chest = d.area.areas[0]!.interactables!.find((i) => i.id === 'chest') as { search: { table: string } };
      chest.search.table = 'nowhere';
    });
    expect(errors).toHaveLength(1);
    expect(errors[0]?.message).toBe('unknown loot table "nowhere"');
    expect(errors[0]?.pointer).toMatch(/^\/areas\/0\/interactables\/\d+\/search\/table$/);
  });
  it('flags a loot item that does not exist, fixed or rolled', () => {
    const errors = check((d) => {
      withBag(d);
      d.items.loot!.tables['chest']!.fixed = ['ghost-item'];
      d.items.loot!.tables['chest']!.entries[0]!.item = 'other-ghost';
    });
    expect(errors.map((e) => [e.file, e.pointer, e.message])).toEqual([
      ['items.json', '/loot/tables/chest/fixed/0', 'unknown item "ghost-item"'],
      ['items.json', '/loot/tables/chest/entries/0/item', 'unknown item "other-ghost"'],
    ]);
  });
});
