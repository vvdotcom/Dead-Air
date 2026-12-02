import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { createValidator } from './validate.ts';
import { fixtureData } from '../__fixtures__/kit-data.ts';
import { DATA_ROLES, type KitData, type Role } from './types.ts';

const schemasDir = fileURLToPath(new URL('../../schemas/', import.meta.url));
const schemaFiles = Object.fromEntries(
  readdirSync(schemasDir)
    .filter((f) => f.endsWith('.schema.json'))
    .map((f) => [f, JSON.parse(readFileSync(schemasDir + f, 'utf8')) as unknown]),
);
const validator = createValidator(schemaFiles);

const CHECKED_ROLES: readonly Role[] = DATA_ROLES;

function errorsAfter(role: Role, mutate: (d: KitData) => void): { pointer: string; message: string }[] {
  const data = fixtureData();
  mutate(data);
  return validator.validate(role, data[role]);
}

describe('kit schemas', () => {
  it('all compile in strict mode', () => {
    expect(validator.compileErrors).toEqual([]);
    expect(validator.roles.length).toBe(Object.keys(schemaFiles).length);
  });

  for (const role of CHECKED_ROLES) {
    it(`the fixture game validates against ${role}`, () => {
      expect(validator.validate(role, fixtureData()[role])).toEqual([]);
    });
  }
});

describe('economy schema rejects', () => {
  it('a buyer that buys main without a flat main price', () => {
    const errors = errorsAfter('economy', (d) => {
      d.economy.buyers[0]!.flat = { banish: 80 };
    });
    expect(errors.some((e) => e.pointer === '/buyers/0/flat' && e.message.includes('main'))).toBe(true);
  });

  it('an unknown clip category', () => {
    const errors = errorsAfter('economy', (d) => {
      (d.economy.buyers[0]!.buys as string[]).push('gossip');
    });
    expect(errors.some((e) => e.pointer === '/buyers/0/buys/5')).toBe(true);
  });

  it('a deadline that is not HH:MM', () => {
    const errors = errorsAfter('economy', (d) => {
      d.economy.buyers[0]!.deadline = '6am';
    });
    expect(errors.some((e) => e.pointer === '/buyers/0/deadline')).toBe(true);
  });
});

describe('endings schema rejects', () => {
  it('two fallback endings', () => {
    const errors = errorsAfter('endings', (d) => {
      d.endings.endings.push({ id: 'second', when: {}, fallback: true, title: 'X', text: 'x' });
    });
    expect(errors.some((e) => e.pointer === '/endings')).toBe(true);
  });

  it('an unknown when key', () => {
    const errors = errorsAfter('endings', (d) => {
      (d.endings.endings[0]!.when as Record<string, unknown>)['moonPhase'] = 'full';
    });
    expect(errors.some((e) => e.pointer === '/endings/0/when' && e.message.endsWith('moonPhase'))).toBe(true);
  });

  it('a main ending without a title', () => {
    const errors = errorsAfter('endings', (d) => {
      delete d.endings.endings[0]!.title;
    });
    expect(errors.some((e) => e.pointer === '/endings/0' && e.message.includes('title'))).toBe(true);
  });
});

describe('events schema rejects', () => {
  it('an unknown effect key', () => {
    const errors = errorsAfter('events', (d) => {
      d.events.roadEvents[0]!.options[0]!.success = { luck: 1 } as never;
    });
    expect(errors.some((e) => e.pointer === '/roadEvents/0/options/0/success')).toBe(true);
  });

  it('a bad outcome string', () => {
    const errors = errorsAfter('events', (d) => {
      d.events.roadEvents[0]!.options[0]!.fail = 'standoff:somebody';
    });
    expect(errors.some((e) => e.pointer === '/roadEvents/0/options/0/fail')).toBe(true);
  });

  it('odds outside 0..100 or not whole', () => {
    expect(errorsAfter('events', (d) => (d.events.roadEvents[0]!.options[0]!.odds = 101)).some((e) => e.pointer.endsWith('/odds'))).toBe(true);
    expect(errorsAfter('events', (d) => (d.events.roadEvents[0]!.options[0]!.odds = 50.5)).some((e) => e.pointer.endsWith('/odds'))).toBe(true);
  });

  it('an unknown requirement form', () => {
    const errors = errorsAfter('events', (d) => {
      d.events.roadEvents[0]!.options[0]!.requires = 'moon>=1';
    });
    expect(errors.some((e) => e.pointer === '/roadEvents/0/options/0/requires')).toBe(true);
  });

  it('a rider reaction other than leaves', () => {
    const errors = errorsAfter('events', (d) => {
      d.events.roadEvents[1]!.options[2]!.riderReaction = { ace: 'sulks' } as never;
    });
    expect(errors.some((e) => e.pointer === '/roadEvents/1/options/2/riderReaction/ace')).toBe(true);
  });
});

describe('items schema rejects', () => {
  it('slots that are not two whole numbers', () => {
    const errors = errorsAfter('items', (d) => {
      d.items.items[0]!.slots = [1, 1, 1] as never;
    });
    expect(errors.some((e) => e.pointer === '/items/0/slots')).toBe(true);
  });

  it('a negative price', () => {
    expect(errorsAfter('items', (d) => (d.items.items[0]!.price = -1)).some((e) => e.pointer === '/items/0/price')).toBe(true);
  });
});

describe('riders schema rejects', () => {
  it('a rider without leavesIf', () => {
    const errors = errorsAfter('riders', (d) => {
      delete (d.riders.riders[0] as Partial<KitData['riders']['riders'][number]>).leavesIf;
    });
    expect(errors.some((e) => e.pointer === '/riders/0' && e.message.includes('leavesIf'))).toBe(true);
  });

  it('a negative patience', () => {
    expect(errorsAfter('riders', (d) => (d.riders.patience = -1)).some((e) => e.pointer === '/patience')).toBe(true);
  });
});

describe('scanner schema rejects', () => {
  it('a static call keyed by something other than a number', () => {
    const errors = errorsAfter('scanner', (d) => {
      d.scanner.staticCalls = { high: 'WE SEE YOU' };
    });
    expect(errors.some((e) => e.pointer === '/staticCalls')).toBe(true);
  });
});

describe('upgrades schema rejects', () => {
  it('an unknown slot', () => {
    expect(errorsAfter('upgrades', (d) => (d.upgrades.upgrades[0]!.slot = 'trunk' as never)).some((e) => e.pointer === '/upgrades/0/slot')).toBe(
      true,
    );
  });

  it('a kit-read effect with the wrong type', () => {
    const errors = errorsAfter('upgrades', (d) => {
      d.upgrades.upgrades[0]!.effect = { signalAtVan: 'two' };
    });
    expect(errors.some((e) => e.pointer === '/upgrades/0/effect/signalAtVan')).toBe(true);
  });

  it('but allows game-specific effect keys', () => {
    expect(errorsAfter('upgrades', (d) => (d.upgrades.upgrades[0]!.effect = { anyGameKey: true }))).toEqual([]);
  });
});

describe('tightened schemas reject', () => {
  it('a call area without a drive', () => {
    const errors = errorsAfter('area', (d) => {
      delete d.area.areas[0]!.drive;
    });
    expect(errors.some((e) => e.pointer === '/areas/0' && e.message.includes('drive'))).toBe(true);
  });

  it('a game without the confrontation numbers', () => {
    const errors = errorsAfter('game', (d) => {
      delete (d.game as Partial<KitData['game']>).confrontation;
    });
    expect(errors.some((e) => e.pointer === '/' && e.message.includes('confrontation'))).toBe(true);
  });

  it('an unknown signal bar location', () => {
    const errors = errorsAfter('game', (d) => {
      (d.game.signal.bars as Record<string, number>)['moon'] = 1;
    });
    expect(errors.some((e) => e.pointer === '/signal/bars' && e.message.endsWith('moon'))).toBe(true);
  });

  it('exposureToStatic in the standoff rules (it lives in the game config)', () => {
    const errors = errorsAfter('standoff', (d) => {
      (d.standoff as unknown as Record<string, unknown>)['exposureToStatic'] = 2;
    });
    expect(errors.some((e) => e.pointer === '/' && e.message.endsWith('exposureToStatic'))).toBe(true);
  });

  it('a standoff cost, effect or intent key outside the closed vocabulary (spec standoff, Req 1.1)', () => {
    const action = (d: KitData) => d.standoff.actions[0] as unknown as { cost: Record<string, unknown>; effect: Record<string, unknown> };
    expect(errorsAfter('standoff', (d) => (action(d).cost['gold'] = 1)).some((e) => e.pointer === '/actions/0/cost')).toBe(true);
    expect(errorsAfter('standoff', (d) => (action(d).effect['teleport'] = true)).length).toBeGreaterThan(0);
    expect(errorsAfter('standoff', (d) => ((d.standoff.intents as Record<string, unknown>)['WAIT'] = { dance: 1 })).some((e) => e.pointer === '/intents/WAIT')).toBe(true);
    expect(errorsAfter('standoff', (d) => delete (d.standoff as Partial<KitData['standoff']>).roundMinutes).some((e) => e.message.includes('roundMinutes'))).toBe(true);
  });

  it('an entity standoff without a short name, an unknown onGet, a standoff scene without its sheet', () => {
    const drifter = (d: KitData) => d.entity.entities[2]!;
    expect(errorsAfter('entity', (d) => delete (drifter(d).standoff as Partial<NonNullable<KitData['entity']['entities'][0]['standoff']>>).short).some((e) => e.message.includes('short'))).toBe(true);
    expect(errorsAfter('entity', (d) => (drifter(d).standoff!.want.onGet = 'explode' as never)).some((e) => e.pointer === '/entities/2/standoff/want/onGet')).toBe(true);
    expect(errorsAfter('entity', (d) => delete (drifter(d).standoffScene as Partial<NonNullable<KitData['entity']['entities'][0]['standoffScene']>>).sheet).some((e) => e.message.includes('sheet'))).toBe(true);
  });

  it('an item or rider standoff key outside the vocabulary', () => {
    expect(errorsAfter('items', (d) => (d.items.items[3]!.standoff = { fly: 1 } as never)).some((e) => e.pointer === '/items/3/standoff')).toBe(true);
    expect(errorsAfter('riders', (d) => (d.riders.riders[1]!.skill = { standoff: { fly: 1 } as never })).some((e) => e.pointer === '/riders/1/skill/standoff')).toBe(true);
  });

  it('a banish clip that is not a string or null', () => {
    const errors = errorsAfter('entity', (d) => {
      d.entity.entities[0]!.shot!.banish!.clip = 3 as never;
    });
    expect(errors.some((e) => e.pointer === '/entities/0/shot/banish/clip')).toBe(true);
  });
});

describe('game schema: display, boot, player, sandbox', () => {
  const blocks = {
    display: { scaleMode: 'integer' },
    boot: { background: 'K', loadingBar: { rect: [10, 10, 100, 8], border: 'C1', track: 'K', fill: 'C1' }, backgrounds: ['bg_road.png'], sheets: ['hero'] },
    player: {
      sheet: 'hero',
      facing: 'right',
      walkPxPerSecond: 100,
      anims: { idle: 'hero-idle', walk: 'hero-walk', turn: 'hero-turn', record: 'hero-record', walkRecord: 'hero-walk-record' },
    },
    sandbox: {
      seed: 1,
      call: 'old-mill',
      playerStartX: 600,
      debug: { staticStep: 10, nerveStep: -1 },
      backgrounds: [
        {
          id: 'road',
          area: 'road',
          signal: 'highway',
          live: 'bg_road.png',
          tape: null,
          groundY: 500,
          van: { sheet: 'car', anim: 'car-parked', x: 200 },
          lights: [{ ramp: 'LIGHT', circle: [10, 10, 5] }, { ramp: 'HEAD', strip: 2, cone: { x: 1, y: 2, angleDeg: 0, halfAngleDeg: 20, length: 90 } }],
        },
        { id: 'mill', area: 'old-mill', signal: 'area', live: 'bg_mill.png', tape: 'bg_mill_tape.png', groundY: 400, van: null, lights: [] },
      ],
    },
  };
  function withBlocks(change: (g: Record<string, unknown>) => void): { pointer: string; message: string }[] {
    return errorsAfter('game', (d) => {
      const g = d.game as unknown as Record<string, unknown>;
      Object.assign(g, structuredClone(blocks));
      change(g);
    });
  }

  it('accepts the blocks', () => {
    expect(withBlocks(() => {})).toEqual([]);
  });

  it('rejects a bad facing', () => {
    const errors = withBlocks((g) => ((g['player'] as Record<string, unknown>)['facing'] = 'up'));
    expect(errors.some((e) => e.pointer === '/player/facing')).toBe(true);
  });

  it('rejects a lower-case palette key', () => {
    const errors = withBlocks((g) => ((g['boot'] as Record<string, unknown>)['background'] = 'k'));
    expect(errors.some((e) => e.pointer === '/boot/background')).toBe(true);
  });

  it('rejects an unknown scale mode', () => {
    const errors = withBlocks((g) => ((g['display'] as Record<string, unknown>)['scaleMode'] = 'stretch'));
    expect(errors.some((e) => e.pointer === '/display/scaleMode')).toBe(true);
  });

  it('rejects a light pool with two shapes, a strip over 4 px or an unknown ramp', () => {
    const pool = (p: Record<string, unknown>) => withBlocks((g) => {
      const sb = g['sandbox'] as { backgrounds: { lights: unknown[] }[] };
      sb.backgrounds[0]!.lights = [p];
    });
    expect(pool({ ramp: 'LIGHT', circle: [1, 1, 1], rect: [0, 0, 1, 1] }).some((e) => e.pointer === '/sandbox/backgrounds/0/lights/0')).toBe(true);
    expect(pool({ ramp: 'LIGHT', strip: 5, circle: [1, 1, 1] }).some((e) => e.pointer === '/sandbox/backgrounds/0/lights/0/strip')).toBe(true);
    expect(pool({ ramp: 'GLOW', circle: [1, 1, 1] }).some((e) => e.pointer === '/sandbox/backgrounds/0/lights/0/ramp')).toBe(true);
  });

  it('rejects a loading bar rect that is not four whole numbers', () => {
    const errors = withBlocks((g) => (((g['boot'] as Record<string, unknown>)['loadingBar'] as Record<string, unknown>)['rect'] = [1, 2, 3]));
    expect(errors.some((e) => e.pointer === '/boot/loadingBar/rect')).toBe(true);
  });
});

describe('tape schemas reject', () => {
  it('a clue tool token outside the closed set', () => {
    const errors = errorsAfter('puzzle', (d) => {
      d.puzzle.chains[0]!.steps[0]!.clue = { type: 'tape-visual', source: 'crate', tool: 'pause+squint' };
    });
    expect(errors.some((e) => e.pointer === '/chains/0/steps/0/clue/tool')).toBe(true);
  });

  it('a clue without a source', () => {
    const errors = errorsAfter('puzzle', (d) => {
      delete (d.puzzle.chains[0]!.steps[0]!.clue as Partial<{ source: string }>).source;
    });
    expect(errors.some((e) => e.pointer === '/chains/0/steps/0/clue' && e.message.includes('source'))).toBe(true);
  });

  it('a tape meter without samplesPerSecond', () => {
    const errors = errorsAfter('game', (d) => {
      delete (d.game.meters.tape as Partial<KitData['game']['meters']['tape']>).samplesPerSecond;
    });
    expect(errors.some((e) => e.pointer === '/meters/tape' && e.message.includes('samplesPerSecond'))).toBe(true);
  });

  it('a date stamp start that is not MMM.DD YYYY', () => {
    const errors = errorsAfter('game', (d) => {
      d.game.dateStamp.start = '1990-12-31';
    });
    expect(errors.some((e) => e.pointer === '/dateStamp/start')).toBe(true);
  });

  it('glitch odds over 100', () => {
    const errors = errorsAfter('game', (d) => {
      d.game.dateStamp.glitchPercent = 101;
    });
    expect(errors.some((e) => e.pointer === '/dateStamp/glitchPercent')).toBe(true);
  });
});

describe('containers to search (spec inventory-loot task 10)', () => {
  const withChest = (search: Record<string, unknown>) => (d: KitData): void => {
    d.area.areas[0]!.interactables!.push({ id: 'chest', room: 'shed', rect: [400, 180, 40, 40], search } as never);
  };
  it('accepts a full search block, with or without nerve', () => {
    expect(errorsAfter('area', withChest({ minutes: 1, noise: 2, table: 'chest', grid: [3, 3] }))).toEqual([]);
    expect(errorsAfter('area', withChest({ minutes: 2, noise: 0, table: 'body', grid: [2, 2], nerve: 1 }))).toEqual([]);
  });
  it('rejects a search without its grid, table, minutes or noise, or with an unknown key', () => {
    for (const missing of ['grid', 'table', 'minutes', 'noise']) {
      const block: Record<string, unknown> = { minutes: 1, noise: 2, table: 'chest', grid: [3, 3] };
      delete block[missing];
      expect(errorsAfter('area', withChest(block)).length, missing).toBeGreaterThan(0);
    }
    expect(errorsAfter('area', withChest({ minutes: 1, noise: 2, table: 'chest', grid: [3, 3], gives: 'x' })).length).toBeGreaterThan(0);
    expect(errorsAfter('area', withChest({ minutes: 1, noise: 2, table: 'chest', grid: [3] })).length).toBeGreaterThan(0);
  });
});
