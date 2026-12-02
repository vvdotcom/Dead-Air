// A small generic game used by the kit tests. No names from any real game: kit tests never read games/.
import type { KitData, Manifest, ShopBindings } from '../data/types.ts';

export function fixtureData(): KitData {
  return {
    game: {
      title: 'TEST NIGHTS',
      resolution: { width: 640, height: 360 },
      theme: 'test-theme',
      nights: 3,
      nightScaling: { '1': 1, '2': 1.25, '3': 1.5 },
      clock: { start: '23:00', end: '06:00', gameSecondsPerRealSecond: 4, priceDropFrom: '04:00', priceDropPerHour: 0.25 },
      start: { cash: 100, gasGallons: 5, batteryPacks: 1, cassettes: 2, cassetteMinutes: 30, nerve: 10, static: 0, conscience: 3 },
      rent: { amount: 500, dueAtDawnOfNight: 3 },
      signal: {
        bars: { highway: 3, vanWithRoofAntenna: 2, vanWithout: 0, areaDefault: 0 },
        neededFor: { sellByPhone: 1, call911: 1, pageFriend: 1 },
        noServiceSound: 'no_service',
        highwayDetour: { minutes: 20, miles: 10 },
        spotWalkSeconds: 20,
      },
      meters: {
        nerve: { min: 0, max: 10, scope: 'night', atMin: 'drop-camera' },
        battery: { min: 0, max: 100, scope: 'pack', drainPerSecond: { recording: 0.5, light: 0.3, shot: 1.2 }, atMin: 'dark' },
        tape: { scope: 'cassette', atMin: 'cannot-record', samplesPerSecond: 10 },
        gas: { scope: 'run', drivePerMile: 0.1, idlePer10Min: 0.1, atMin: 'stranded' },
        static: {
          min: 0,
          max: 100,
          scope: 'run',
          atMax: 'ending:static',
          thresholds: [
            { at: 30, effect: 'first-sign' },
            { at: 60, effect: 'second-sign' },
            { at: 100, effect: 'the-end' },
          ],
          exposurePerEntityMinute: 1,
          exposureToStatic: 2,
        },
        conscience: { min: 0, max: 5, scope: 'run' },
      },
      noise: { walk: 1, run: 3, recordPerSecond: 2, talk: 2, decayPerSecond: 1.5, max: 10 },
      van: { idleChargePer10Min: 10, tankGallons: 10 },
      confrontation: { escape: { static: 5 }, banishDefault: { static: -20 } },
      dateStamp: { format: 'MMM.DD YYYY / h:mm AM', start: 'DEC.31 1990', glitchYear: '1900', glitchFromStatic: 30, glitchPercent: 50 },
      player: {
        sheet: 'walker',
        facing: 'right',
        walkPxPerSecond: 100,
        runPxPerSecond: 200,
        figure: [-10, -60, 20, 60],
        lens: [12, -50],
        walkRecordBackFacing: 'left',
        anims: { idle: 'w-idle', walk: 'w-walk', turn: 'w-turn', record: 'w-record', walkRecord: 'w-walk-record', walkRecordBack: 'w-walk-back' },
      },
      explore: {
        start: { seed: 1, call: 'old-mill', parking: 'near' },
        reachPx: 16,
        viewfinder: { width: 160, height: 90, arm: 6, thickness: 1, colours: { rec: 'C1', idle: 'T2' } },
        cameraLight: { ramp: 'LIGHT', strip: 2, halfAngleDeg: 10, length: 160, heldFraction: 0.5 },
        prompt: { font: 'label', scale: 1, gap: 4, colour: 'C1', outline: 'K' },
        caption: { font: 'text', scale: 1, seconds: 3, colour: 'C1', outline: 'K' },
        inspect: { scale: 1, backdrop: 'K' },
        carried: { at: [10, 300], cell: 14, gap: 4, showSeconds: 3, font: 'label', scale: 1, colour: 'C1' },
        labels: { take: 'TAKE', look: 'LOOK', use: 'USE', up: 'UP', down: 'DOWN', door: 'OPEN', van: 'TO VAN', inVan: 'VAN', nightOver: 'OVER', cantUse: 'NO' },
      },
    },
    area: {
      areas: [
        {
          id: 'old-mill',
          name: 'The Old Mill',
          background: { live: 'mill.png', tape: 'mill_tape.png' },
          call: { code: '10-1', text: 'Lights at the mill' },
          main: 'shade',
          lesser: ['drifter'],
          parking: [
            { id: 'near', walkSeconds: 10, vanVisits: 'drifter', spotlight: 'deep' },
            { id: 'far', walkSeconds: 60, vanVisits: null, spotlight: null },
          ],
          drive: { minutes: 10, miles: 8 },
          signal: [
            { where: 'roof', bars: 1 },
            { where: 'tower', bars: 2, walkSeconds: 40 },
          ],
          chain: 'mill',
          interactables: [
            { id: 'crate', room: 'yard', rect: [100, 100, 40, 40], live: 'an empty crate', tape: 'a hand inside the crate', step: 'mill-1' },
            { id: 'stairs', room: 'yard', live: { count: 3, rects: [[200, 100, 20, 20], [230, 100, 20, 20], [260, 100, 20, 20]] }, tape: { count: 4, rects: [[200, 100, 20, 20], [230, 100, 20, 20], [260, 100, 20, 20], [290, 100, 20, 20]] } },
            { id: 'note', room: 'loft', tape: 'GET OUT', step: 'mill-2' },
            { id: 'wheel', room: 'yard', circle: [400, 200, 30], live: 'still', tape: 'turning backwards' },
            { id: 'lamp-switch', room: 'yard', rect: [50, 50, 10, 10], light: 'yard' },
            { id: 'radio', room: 'loft', audio: 'radio_hiss', tape: 'a voice under the hiss', step: 'mill-3' },
            { id: 'flare-box', room: 'shed', rect: [560, 200, 20, 20], live: 'a box of flares', pickup: 'flare' },
            { id: 'poster', room: 'loft', rect: [600, 60, 20, 30], live: 'a torn poster', tape: 'the poster is whole', inspect: { live: 'poster_live.png', tape: 'poster_tape.png' } },
          ],
          // Exploration fixture: a ground floor of two rooms joined by a passage (yard, shed), a cellar under them by stairs,
          // a loft on its own screen up a ladder, a locked vault with no floor yet, and the way to the van.
          rooms: [
            {
              id: 'yard',
              rect: [0, 40, 300, 200],
              floor: 240,
              exits: [
                { to: 'shed' },
                { to: 'cellar', kind: 'stairs', x: 250, landing: 260 },
                { to: 'loft', kind: 'ladder', x: 60, landing: 150 },
                { kind: 'van', x: 20 },
              ],
            },
            {
              id: 'shed',
              rect: [310, 40, 300, 200],
              floor: 236,
              exits: [{ to: 'yard' }, { to: 'vault', kind: 'door', x: 520, requires: 'vault' }],
            },
            { id: 'cellar', rect: [0, 250, 610, 100], floor: 350, exits: [{ to: 'yard', kind: 'stairs', x: 260, landing: 250 }] },
            {
              id: 'loft',
              rect: null,
              walk: [100, 600],
              floor: 340,
              background: { live: 'loft.png', tape: 'loft_tape.png' },
              ambience: 'amb_loft',
              exits: [{ to: 'yard', kind: 'ladder', x: 150, landing: 60 }],
            },
            { id: 'vault', rect: null, background: 'vault.png', exits: [{ to: 'shed', kind: 'door' }] },
          ],
          entry: { room: 'yard', x: 40, facing: 'right' },
          placements: [{ entity: 'shade', room: 'shed', x: 450, facing: 'left', live: null }],
          lights: [{ ramp: 'LIGHT', strip: 2, circle: [40, 100, 30] }],
        },
        {
          id: 'quarry',
          name: 'Quarry',
          background: { live: 'quarry.png' },
          call: { code: '10-2', text: 'Noise at the quarry' },
          main: 'lurker',
          lesser: [],
          parking: [{ id: 'near', walkSeconds: 20, vanVisits: null, spotlight: null }],
          drive: { minutes: 15, miles: 12 },
          signal: [],
          chain: 'quarry',
        },
        {
          id: 'pier',
          name: 'Pier',
          background: { live: 'pier.png' },
          call: { code: '10-3', text: 'Someone on the pier' },
          main: 'shade',
          lesser: ['drifter'],
          parking: [{ id: 'mid', walkSeconds: 30, vanVisits: 'rare', spotlight: null }],
          drive: { minutes: 5, miles: 4 },
          signal: [{ where: 'end', bars: 1 }],
          chain: 'pier',
        },
        // 0 keeps the loop tests free of road events; road tests set it with fixtureCtx(roadEvents(2)).
        { id: 'the-road', name: 'The Road', background: { live: ['road.png'] }, eventsPerDrive: 0 },
      ],
    },
    entity: {
      entities: [
        {
          id: 'shade',
          name: 'The Shade',
          kind: 'main',
          origin: 'Test folklore',
          sprite: 'test-sprite',
          figure: [-10, -100, 20, 100],
          rule: { type: 'moves-when-unobserved' },
          shot: {
            durationSeconds: 45,
            qualityPerSecondFramed: 2,
            atLens: 'film-it',
            banish: { requiresChain: 'mill', action: 'pull', clip: 'Lights Out' },
          },
        },
        {
          id: 'lurker',
          name: 'The Lurker',
          kind: 'main',
          origin: 'Test folklore',
          sprite: 'test-sprite',
          rule: { type: 'hunts-sound' },
          shot: {
            durationSeconds: 30,
            qualityPerSecondFramed: 2,
            atLens: 'film-it',
            banish: { requiresChain: 'quarry', action: 'burn', clip: null, static: -30, conscience: 1 },
          },
        },
        {
          id: 'drifter',
          name: 'The Drifter',
          kind: 'lesser',
          origin: 'Test folklore',
          sprite: 'test-sprite',
          standoff: {
            hold: 4,
            reach: ['ROAD', 'DOOR', 'SEAT'],
            startReach: 0,
            short: 'DRIFTER',
            want: { text: 'A ride.', rightAnswer: 'item:map', onGet: 'inside' },
            shy: { film: true, light: false },
            lines: { ASK: 'GOING MY WAY?', light: 'IT DOES NOT BLINK' },
            intents: ['ASK', 'APPROACH', 'STARE', 'WAIT', 'MIMIC'],
          },
          standoffScene: { sheet: 'test-standoff', image: 'test_standoff.png', size: [800, 500], sfx: 'test_knock' },
        },
        { id: 'gull', name: 'Gull', kind: 'omen', origin: 'Test folklore', sprite: 'test-sprite', rule: { type: 'omen' } },
      ],
    },
    puzzle: {
      chains: [
        {
          id: 'mill',
          steps: [
            { id: 'mill-1', title: 'Step', clue: { type: 'tape-visual', source: 'crate', tool: 'pause' }, solve: 'look', unlocks: 'door' },
            { id: 'mill-2', title: 'Slow', clue: { type: 'slow', source: 'note', tool: 'slow-1/4' }, solve: 'read', unlocks: 'loft' },
            { id: 'mill-3', title: 'Backwards', clue: { type: 'reverse', source: 'radio', tool: 'reverse+audio' }, solve: 'listen', unlocks: 'cellar' },
            { id: 'mill-4', title: 'Step by step', clue: { type: 'frame-step', source: 'stairs', tool: 'frame-step' }, solve: 'count', unlocks: 'hatch' },
            { id: 'mill-5', title: 'Hum', clue: { type: 'audio-only', source: 'radio', tool: 'audio' }, solve: 'hum', unlocks: 'tune' },
            { id: 'mill-6', title: 'Finale', clue: null, solve: 'go', unlocks: 'confrontation:mill' },
          ],
        },
      ],
    },
    standoff: {
      actionsPerRound: 2,
      roundMinutes: 1,
      actions: [
        { id: 'film', key: '1', label: 'FILM', cost: { tapeMinutes: 1 }, effect: { holdIfShy: -1, exposure: 1, footage: true } },
        { id: 'light', key: '2', label: 'LIGHT', cost: { battery: 10 }, effect: { reachIfShy: 1 } },
        { id: 'talk', key: '3', label: 'TALK', cost: { nerve: 1 }, effect: { revealWant: true, holdIfRightAnswer: -2, answersAsk: true } },
        { id: 'lie', key: '4', label: 'LIE', cost: {}, limit: 'once-per-night-per-entity', effect: { hold: -2, ifKnown: { reach: -1 } } },
        { id: 'item', key: '5', label: 'ITEM', cost: { item: 1 }, effect: 'per-item' },
        { id: 'rider', key: '6', label: 'RIDE-ALONG', cost: { patience: 1 }, effect: 'per-rider' },
        { id: 'wait', key: '7', label: 'WAIT', cost: {}, effect: { nerve: 1, entityActsTwice: true } },
        { id: 'back-off', key: '8', label: 'BACK OFF', cost: {}, effect: { end: 'following', nextStartReach: -1 } },
      ],
      intents: {
        APPROACH: { reach: -1 },
        ASK: { ifUnanswered: { nerve: -1 } },
        STARE: { ifFilming: { exposure: 1 } },
        MIMIC: { riderPatience: -1 },
        WAIT: { hold: 1 },
      },
      outcomes: { gone: 'hold 0', following: 'backed off', inside: 'got in', 'got-want': 'reach 0' },
    },
    economy: {
      buyers: [
        {
          id: 'paper',
          name: 'The Paper',
          buys: ['ordinary', 'entity-trimmed', 'entity-kept', 'main', 'banish'],
          pricePerMinute: { ordinary: 20, entityTrimmed: 20, entityKept: 50 },
          flat: { main: 200, banish: 80 },
          staticMultiplier: 1,
          deadline: '06:00',
          priceDrops: true,
          liveFeed: true,
        },
        {
          id: 'wire',
          name: 'The Wire',
          buys: ['entity-kept', 'main'],
          pricePerMinute: { entityKept: 100 },
          flat: { main: 500 },
          staticMultiplier: 2,
          deadline: '09:00',
          strengthensEntity: true,
        },
      ],
      staticOnSell: { entityKeptPerMinute: 4, mainFilmIt: 25 },
      staticOnBurn: { entityClipPerMinute: -3 },
      shop: { fuelPerGallon: 1.5, cassette: 4, batteryPack: 30, coffee: 1, flare: 3 },
      actionMinutes: { trim: 5, burn: 5, sell: 5 },
    },
    endings: {
      endings: [
        { id: 'made-it', when: { rentPaid: true, staticBelow: 70 }, title: 'MADE IT', text: 'You paid.' },
        { id: 'famous', when: { rentPaid: true, staticAtLeast: 70 }, title: 'FAMOUS', text: 'You paid, loudly.' },
        { id: 'quiet', when: { rentPaid: false, banishesAtLeast: 2 }, title: 'QUIET', text: 'It is quiet.' },
        { id: 'static', when: { staticAtLeast: 100 }, title: 'STATIC', text: 'Snow.' },
        { id: 'broke', when: {}, fallback: true, title: 'BROKE', text: 'Nothing left.' },
        { id: 'buddy', when: { riderStayedAllNights: true }, modifier: true, text: 'Your friend stayed.' },
      ],
    },
    events: {
      roadEvents: [
        {
          id: 'flat-tyre',
          title: 'Flat tyre',
          text: 'Thump, thump.',
          options: [
            { label: 'Change it', odds: 70, success: { timeMinutes: 15 }, fail: { timeMinutes: 30, nerve: -1 } },
            { label: 'Push on', odds: 50, success: {}, fail: 'stranded' },
          ],
        },
        {
          id: 'stranger',
          title: 'A stranger',
          text: 'Someone waves.',
          omen: 'gull',
          options: [
            { label: 'Pick up', odds: 60, success: 'standoff:drifter@van', fail: { nerve: -2 } },
            { label: 'Ask Pal', odds: 100, requires: 'rider:pal', success: { gas: 1 } },
            { label: 'Lie', odds: 60, success: {}, fail: { conscience: -1 }, riderReaction: { ace: 'leaves' } },
          ],
        },
        {
          id: 'shortcut',
          title: 'Shortcut',
          text: 'A dirt road.',
          options: [
            { label: 'Take it', odds: 100, success: { timeMinutes: -5 } },
            { label: 'Call it in', odds: 100, requires: 'signal>=1', success: { conscience: 1 } },
            { label: 'Patch up', odds: 0, requires: 'item:first-aid', success: { conscience: 1 } },
          ],
        },
      ],
    },
    items: {
      items: [
        { id: 'coffee', name: 'Coffee', slots: [1, 1], icon: 'cup', use: { nerve: 2 }, price: 1 },
        { id: 'battery-pack', name: 'Battery pack', slots: [1, 1], icon: 'batt', use: { battery: 100 }, price: 30 },
        { id: 'cassette', name: 'Cassette', slots: [1, 1], icon: 'tape', price: 4 },
        { id: 'flare', name: 'Flare', slots: [1, 1], icon: 'flare', standoff: { holdAll: -1 }, price: 3 },
        { id: 'chalk', name: 'Chalk line', slots: [1, 1], icon: 'aid', standoff: { reach: 2 } },
        { id: 'map', name: 'Map', slots: [2, 1], icon: 'map', standoff: { answers: 'drifter', holdIfRightAnswer: -2 } },
        { id: 'bell', name: 'Bell', slots: [1, 1], icon: 'bell', standoff: { lure: true } },
        { id: 'first-aid', name: 'First aid', slots: [1, 1], icon: 'aid', use: { conscience: 1 } },
      ],
      grid: { columns: 6, rows: 4, cell: 72, origin: [0, 0], background: 'grid.png' },
    },
    riders: {
      perNight: 1,
      patience: 3,
      riders: [
        { id: 'pal', name: 'Pal', role: 'Mechanic', skill: { van: 'fix' }, leavesIf: 'film-the-hurt', line: 'Easy.' },
        { id: 'ace', name: 'Ace', role: 'Driver', skill: { standoff: { reach: 1 } }, leavesIf: 'lie-to-police', line: 'Go.' },
      ],
    },
    scanner: { codes: { '10-1': 'Prowler', '10-2': 'Noise', '10-3': 'Unknown' }, ambientCalls: [], staticCalls: {} },
    upgrades: {
      perDusk: 1,
      upgrades: [
        { id: 'antenna', name: 'Antenna', slot: 'roof', price: 50, effect: { signalAtVan: 2 } },
        { id: 'mast', name: 'Mast', slot: 'roof', price: 200, effect: { sellLiveFullPrice: true, disablesTrimAndBurn: true } },
        { id: 'belt', name: 'Belt', slot: 'back', size: [2, 1], price: 20, effect: { carryPacks: 2, someGameOnlyKey: true } },
      ],
    },
  };
}

export const fixtureManifest: Manifest = {
  'areas.json': 'area',
  'economy.json': 'economy',
  'endings.json': 'endings',
  'entities.json': 'entity',
  'events.json': 'events',
  'game.json': 'game',
  'items.json': 'items',
  'puzzles.json': 'puzzle',
  'riders.json': 'riders',
  'scanner.json': 'scanner',
  'standoff.json': 'standoff',
  'upgrades.json': 'upgrades',
};

/** The fixture as data files keyed by file name. */
export function fixtureFiles(): Record<string, unknown> {
  const data = fixtureData() as unknown as Record<string, unknown>;
  return Object.fromEntries(Object.entries(fixtureManifest).map(([file, role]) => [file, data[role]]));
}

export const fixtureShop: ShopBindings = {
  fuelPerGallon: { meter: 'gas' },
  cassette: { item: 'cassette', becomes: 'cassette' },
  batteryPack: { item: 'battery-pack', becomes: 'pack' },
  coffee: { item: 'coffee' },
  flare: { item: 'flare' },
};
