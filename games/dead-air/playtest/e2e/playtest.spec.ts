import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { clickRoad, finishNight, openPlaytest, phase, screenshotsDir, send, shot, state, watchConsole } from './helpers.ts';

test.describe('playtest page', () => {
  let problems: string[] = [];

  test.beforeEach(({ page }) => {
    problems = watchConsole(page);
  });

  test.afterEach(() => {
    expect(problems, 'console errors and warnings').toEqual([]);
  });

  test('data errors stop the run and are listed by file', async ({ page }) => {
    await openPlaytest(page, '?break=game.json');
    const errors = page.locator('#data-errors');
    await expect(errors).toBeVisible();
    await expect(errors).toContainText('game.json');
    await expect(page.locator('#debug')).toBeVisible();
    expect(await state(page)).toBeNull();
    await shot(page, 'data-error');
  });

  test('a run starts at Dusk with the seed from the URL', async ({ page }) => {
    await openPlaytest(page, '?seed=1996');
    const s = await state<{ phase: string; seed: number; night: number }>(page);
    expect(s).toMatchObject({ phase: 'dusk', seed: 1996, night: 1 });
    await expect(page.locator('#header')).toContainText('seed 1996');
    await expect(page.locator('#log .entry').first()).toBeVisible();
    await shot(page, 'dusk');
  });
});

test.describe('the rough loop', () => {
  let problems: string[] = [];

  test.beforeEach(({ page }) => {
    problems = watchConsole(page);
  });

  test.afterEach(() => {
    expect(problems, 'console errors and warnings').toEqual([]);
  });

  test('night 1 by clicking, nights 2 and 3 by dispatch, to the ending', async ({ page }) => {
    await openPlaytest(page, '?seed=1996');
    const click = async (selector: string, expected: string): Promise<void> => {
      await page.locator(selector).first().click();
      expect(await phase(page)).toBe(expected);
    };

    await expect(page.locator('[data-testid="buy-coffee"] .cost')).toHaveText('cash -$1.00');
    await click('[data-testid="buy-coffee"]', 'dusk');
    expect((await state<{ inventory: Record<string, number>; meters: { cash: number } }>(page)).inventory['coffee']).toBe(1);
    await page.locator('[data-action="pickRider"]').first().click();
    expect((await state<{ rider: { id: string } | null }>(page)).rider).not.toBeNull();
    await click('[data-action="pickCall"]', 'drive');
    // The cards show the exact odds from events.json.
    const firstCard = page.locator('[data-event]').first();
    await expect(firstCard.locator('button .cost').first()).toContainText('%');
    await shot(page, 'drive');
    await clickRoad(page);
    expect(await page.locator('[data-event]:not([data-resolved])').count()).toBe(0);
    await click('[data-testid="arrive"]', 'park');
    await shot(page, 'park');
    await click('[data-action="park"]', 'area');

    // Explore: the label shows the game time, and the clock moves by exactly that.
    const before = await state<{ clockSec: number }>(page);
    await expect(page.locator('[data-testid="explore"] .cost')).toHaveText('+10 min');
    await click('[data-testid="explore"]', 'area');
    expect((await state<{ clockSec: number }>(page)).clockSec - before.clockSec).toBe(600);

    // Record: the battery change in the label equals the change in the state.
    const recordLabel = (await page.locator('[data-testid="record-ordinary"] .cost').textContent()) ?? '';
    const labelBattery = Number(/battery (-?[\d.]+)/.exec(recordLabel)?.[1]);
    const batteryBefore = (await state<{ packs: number[] }>(page)).packs[0] ?? 0;
    await click('[data-testid="record-ordinary"]', 'area');
    const after = await state<{ packs: number[]; clips: unknown[] }>(page);
    expect(Number.isFinite(labelBattery)).toBe(true);
    expect((after.packs[0] ?? 0) - batteryBefore).toBeCloseTo(labelBattery, 6);
    expect(after.clips).toHaveLength(1);
    await shot(page, 'area');

    // A lesser horror with a combat block opens the fight placeholder over the Area (spec combat: the knock is a
    // fight now). Run with the camera down (nothing filmed, so no clip), then leave.
    await page.locator('[data-testid="trigger-dark-gnome"]').click();
    await expect(page.locator('#overlay')).toBeVisible();
    await expect(page.locator('#overlay [data-slot="fight"]')).toBeVisible();
    await page.locator('[data-testid="fight-run"]').click();
    await page.locator('[data-testid="fight-leave"]').click();
    await expect(page.locator('#overlay')).toBeHidden();
    await click('[data-testid="chain-complete"]', 'area');
    await click('[data-testid="confront"]', 'confrontation');
    await shot(page, 'confrontation');
    await click('[data-testid="film-it"]', 'van');
    const filmed = await state<{ clips: { category: string; entityId: string | null }[]; flags: { stronger: string[] } }>(page);
    expect(filmed.clips.map((c) => c.category)).toEqual(['ordinary', 'main']);
    expect(filmed.flags.stronger).toEqual(['hat-man']);
    // tape-core: the recorded clip is on tape with its samples; the Film it placeholder clip is not.
    const deck = await state<{ tape: { clips: { id: string; samples: number }[] } }>(page);
    const tape = deck.tape.clips[0];
    expect(tape?.id).toBe('tape-1');
    const tapeCell = page.locator('[data-clip="clip-1"] [data-tape="tape-1"]');
    await expect(tapeCell).toContainText(`tape-1: ${tape?.samples ?? -1} samples`);
    await expect(tapeCell).toContainText('edits: none');
    await expect(page.locator('[data-clip="clip-2"] [data-tape]')).toHaveText('not on tape');
    await click('[data-testid="idle"]', 'van');
    await click('[data-testid="swap-cassette"]', 'van');
    expect((await state<{ activeCassette: string }>(page)).activeCassette).toBe('cassette-2');
    await expect(page.locator('[data-testid="swap-battery"]')).toBeDisabled();
    // No signal at the van without the antenna: selling needs the drive to the highway.
    await expect(page.locator('[data-testid="sell-clip-1-klsm"]')).toBeDisabled();
    await click('[data-testid="drive-to-highway"]', 'van');
    await shot(page, 'van');
    const cashBefore = (await state<{ meters: { cash: number } }>(page)).meters.cash;
    await click('[data-testid="sell-clip-1-klsm"]', 'van');
    const sold = await state<{ meters: { cash: number }; tonight: { sold: unknown[] } }>(page);
    expect(sold.tonight.sold).toHaveLength(1);
    expect(sold.meters.cash).toBeGreaterThan(cashBefore);
    await click('[data-testid="end-night"]', 'sell');
    await shot(page, 'sell');
    await click('[data-testid="go-to-dawn"]', 'dawn');
    await expect(page.locator('.panel')).toContainText('to klsm');
    await shot(page, 'dawn');
    await click('[data-testid="next-night"]', 'dusk');

    for (const night of [2, 3]) {
      expect((await state<{ night: number }>(page)).night).toBe(night);
      await finishNight(page);
    }

    expect(await phase(page)).toBe('ended');
    await expect(page.locator('#ending h2')).not.toBeEmpty();
    await shot(page, 'ended');
  });
});

test.describe('the standoff placeholder', () => {
  let problems: string[] = [];

  test.beforeEach(({ page }) => {
    problems = watchConsole(page);
  });

  test.afterEach(() => {
    expect(problems, 'console errors and warnings').toEqual([]);
  });

  test('a road standoff opens over the Drive, is played round by round, and blocks the road until it ends', async ({ page }) => {
    await openPlaytest(page, '?seed=1');
    for (let seed = 1; seed <= 80; seed++) {
      await page.evaluate((s) => window.__playtest?.restart(s), seed);
      await send(page, { type: 'pickCall', areaId: 'vance-farmhouse' });
      const s = await state<{ drive: { eventIds: string[] } }>(page);
      if (!s.drive.eventIds.includes('hitchhiker')) continue;
      await page.locator('[data-testid="option-hitchhiker-0"]').click();
      if (!(await state<{ pendingStandoff: unknown }>(page)).pendingStandoff) continue;

      const overlay = page.locator('#overlay');
      await expect(overlay).toBeVisible();
      // The want is hidden until the first TALK (spec standoff Req 4.7); the intent and the next one are shown.
      await expect(overlay).toContainText('???');
      await expect(page.locator('[data-testid="standoff-intent"]')).toContainText('ASK');
      await expect(page.locator('[data-testid="standoff-intent"]')).toContainText('THEN: WAIT');
      await expect(page.locator('[data-testid="standoff-frame"]')).toContainText('frame 0');
      const nerve0 = (await state<{ meters: { nerve: number } }>(page)).meters.nerve;
      // TALK shows its Preview cost (1 Nerve) and reveals the want; LIE resolves the round (two cards).
      await expect(page.locator('[data-testid="standoff-card-talk"]')).toContainText('nerve -1');
      await page.locator('[data-testid="standoff-card-talk"]').click();
      await expect(overlay).toContainText('A destination.');
      await page.locator('[data-testid="standoff-card-lie"]').click();
      const played = await state<{ meters: { nerve: number }; pendingStandoff: { round: number; hold: number } }>(page);
      expect(played.meters.nerve).toBe(nerve0 - 1);
      expect(played.pendingStandoff).toMatchObject({ round: 2, hold: 2 });
      await expect(page.locator('[data-testid="standoff-log"] li')).toHaveText(['R1 YOU: TALK - LEARN THE WANT', 'R1 YOU: LIE - HOLD -2', 'R1 HITCHHIKER: ASK - NO EFFECT']);
      await expect(page.locator('[data-testid="standoff-frame"]')).toContainText('frame 1');
      await shot(page, 'standoff');
      const refused = await page.evaluate(() => window.__playtest?.dispatch({ type: 'arrive' }));
      expect(refused?.reason).toBe('a standoff is open');
      await page.locator('[data-testid="standoff-card-back-off"]').click();
      await expect(overlay).toBeHidden();
      const after = await state<{ flags: { following: string[] }; lesser: { last: { outcome: string; rounds: number } } }>(page);
      expect(after.flags.following).toEqual(['hitchhiker']);
      expect(after.lesser.last).toMatchObject({ outcome: 'following', rounds: 2 });
      return;
    }
    throw new Error('no seed in 1..80 opened the hitchhiker standoff');
  });
});

test.describe('the debug panel', () => {
  let problems: string[] = [];

  test.beforeEach(({ page }) => {
    problems = watchConsole(page);
  });

  test.afterEach(() => {
    expect(problems, 'console errors and warnings').toEqual([]);
  });

  test('restart with a seed clears the log and the input list', async ({ page }) => {
    await openPlaytest(page, '?seed=5');
    await send(page, { type: 'pickRider', id: 'rosa' });
    expect((await page.evaluate(() => window.__playtest?.getInputs() ?? [])).length).toBe(1);
    await page.locator('[data-testid="debug-seed"]').fill('4242');
    await page.locator('[data-testid="debug-restart"]').click();
    const s = await state<{ seed: number; rider: unknown }>(page);
    expect(s).toMatchObject({ seed: 4242, rider: null });
    expect(await page.evaluate(() => window.__playtest?.getInputs() ?? [])).toEqual([]);
    const log = await page.evaluate(() => window.__playtest?.getLog() ?? []);
    expect(log[0]?.text).toContain('seed 4242');
    await expect(page.locator('#log .entry').first()).toContainText('seed 4242');
  });

  test('jump reaches every phase from the panel', async ({ page }) => {
    await openPlaytest(page, '?seed=6');
    for (const target of ['drive', 'park', 'area', 'confrontation', 'van', 'sell', 'dawn', 'dusk', 'ended']) {
      await page.locator('[data-testid="debug-jump-phase"]').selectOption(target);
      await page.locator('[data-testid="debug-jump"]').click();
      expect(await phase(page)).toBe(target);
    }
    const inputs = await page.evaluate(() => window.__playtest?.getInputs() ?? []);
    expect(inputs.every((c) => c.type === 'debugJump')).toBe(true);
  });

  test('grant item gives the first aid kit and opens the overpass "Help" option', async ({ page }) => {
    await openPlaytest(page, '?seed=1');
    for (let seed = 1; seed <= 80; seed++) {
      await page.evaluate((s) => window.__playtest?.restart(s), seed);
      await page.locator('[data-testid="debug-grant-item"]').selectOption('first-aid');
      await page.locator('[data-testid="debug-grant"]').click();
      expect((await state<{ inventory: Record<string, number> }>(page)).inventory['first-aid']).toBe(1);
      await send(page, { type: 'pickCall', areaId: 'vance-farmhouse' });
      const s = await state<{ drive: { eventIds: string[] } }>(page);
      if (!s.drive.eventIds.includes('overpass')) continue;
      await expect(page.locator('[data-testid="option-overpass-0"]')).toBeEnabled();
      return;
    }
    throw new Error('no seed in 1..80 drew the overpass');
  });

  test('the leaves button works only for the rider who is riding', async ({ page }) => {
    await openPlaytest(page, '?seed=7');
    await expect(page.locator('[data-testid="debug-leaves-june"]')).toBeDisabled();
    await send(page, { type: 'pickRider', id: 'june' });
    await page.locator('[data-testid="debug-leaves-june"]').click();
    expect((await state<{ ridersLeft: string[] }>(page)).ridersLeft).toEqual(['june']);
  });
});

test.describe('the live clock', () => {
  let problems: string[] = [];

  test.beforeEach(({ page }) => {
    problems = watchConsole(page);
  });

  test.afterEach(() => {
    expect(problems, 'console errors and warnings').toEqual([]);
  });

  test('×16 in the Area moves the clock with recorded ticks, and a phase change pauses it', async ({ page }) => {
    await openPlaytest(page, '?seed=8');
    await send(page, { type: 'debugJump', phase: 'area' });
    await expect(page.locator('[data-testid="speed-0"]')).toHaveAttribute('aria-pressed', 'true');
    const before = (await state<{ clockSec: number }>(page)).clockSec;
    await page.locator('[data-testid="speed-16"]').click();
    await page.waitForTimeout(1300);
    const after = (await state<{ clockSec: number }>(page)).clockSec;
    expect(after - before).toBeGreaterThanOrEqual(16 * 4);
    const inputs = await page.evaluate(() => window.__playtest?.getInputs() ?? []);
    expect(inputs.some((c) => c.type === 'tick')).toBe(true);
    await send(page, { type: 'walkToVan' });
    expect(await page.evaluate(() => (window.__playtest as unknown as { getSpeed(): number }).getSpeed())).toBe(0);
    await expect(page.locator('[data-testid="speed-0"]')).toHaveAttribute('aria-pressed', 'true');
    const stopped = (await state<{ clockSec: number }>(page)).clockSec;
    await page.waitForTimeout(600);
    expect((await state<{ clockSec: number }>(page)).clockSec).toBe(stopped);
  });

  test('REC held at ×1 records one clip on the live clock, listed in the Van clip table (camcorder-view Req 6.8)', async ({ page }) => {
    await openPlaytest(page, '?seed=9');
    await send(page, { type: 'debugJump', phase: 'area' });
    const before = await state<{ packs: number[] }>(page);
    await page.locator('[data-testid="debug-rec-held"]').check();
    await page.locator('[data-testid="speed-1"]').click();
    await page.waitForTimeout(2300);
    await page.locator('[data-testid="debug-rec-held"]').uncheck();
    await page.waitForTimeout(1100);
    await page.locator('[data-testid="speed-0"]').click();
    const after = await state<{ packs: number[]; clips: { id: string }[]; tape: { clips: { id: string }[]; recording: unknown } }>(page);
    expect(after.tape.recording).toBeNull();
    expect(after.clips).toHaveLength(1);
    expect((after.packs[0] ?? 0) < (before.packs[0] ?? 0)).toBe(true);
    const inputs = await page.evaluate(() => window.__playtest?.getInputs() ?? []);
    expect(inputs.some((c) => c.type === 'tick' && (c as { record?: boolean }).record === true)).toBe(true);
    await send(page, { type: 'walkToVan' });
    await expect(page.locator(`[data-clip="${after.clips[0]?.id ?? ''}"] [data-tape="${after.tape.clips[0]?.id ?? ''}"]`)).toBeVisible();
  });
});

test.describe('the exploration panel (spec exploration Req 13)', () => {
  let problems: string[] = [];

  test.beforeEach(({ page }) => {
    problems = watchConsole(page);
  });

  test.afterEach(() => {
    expect(problems, 'console errors and warnings').toEqual([]);
  });

  test('porch spot, the stairs, the spare fuse, and the Hat Man filmed with the light on: an entity-kept clip with its costs', async ({ page }) => {
    await openPlaytest(page, '?seed=10');
    await send(page, { type: 'pickCall', areaId: 'vance-farmhouse' });
    await send(page, { type: 'debugJump', phase: 'park' });
    await page.locator('[data-action="park"]').first().click();
    await expect(page.locator('[data-panel="area-explore"]')).toBeVisible();

    // The entry pose is on the porch, a signal spot.
    await page.locator('[data-testid="explore-step"]').click();
    expect((await state<{ location: { kind: string; spot: string | null } }>(page)).location).toEqual({ kind: 'spot', spot: 'porch' });

    // The stairs from the living room to the hall.
    await page.locator('[data-testid="explore-room"]').selectOption('living');
    await page.locator('[data-testid="exit-hall"]').click();
    expect((await state<{ explore: { at: { room: string } } }>(page)).explore.at.room).toBe('hall');

    // The spare fuse in the kitchen.
    await page.locator('[data-testid="explore-room"]').selectOption('kitchen');
    await page.locator('[data-testid="hotspot-spare-fuse"]').click();
    expect((await state<{ inventory: Record<string, number> }>(page)).inventory['fuse']).toBe(1);
    await expect(page.locator('[data-testid="use-fuse"]')).toBeVisible();

    // The bedroom, facing the Hat Man, light on, REC held for two steps, then released.
    await page.locator('[data-testid="explore-room"]').selectOption('bedroom');
    const x = page.locator('[data-testid="explore-x"]');
    await x.fill('930');
    await x.dispatchEvent('change');
    await page.locator('[data-testid="explore-facing"]').selectOption('right');
    await page.locator('[data-testid="debug-light-on"]').check();
    await page.locator('[data-testid="debug-rec-held"]').check();
    await expect(page.locator('[data-testid="explore-step"] .cost')).toContainText('battery');
    await page.locator('[data-testid="explore-step"]').click();
    await page.locator('[data-testid="explore-step"]').click();
    await page.locator('[data-testid="debug-rec-held"]').uncheck();
    await page.locator('[data-testid="explore-step"]').click();
    const s = await state<{ clips: { category: string; entityId: string | null }[]; explore: { light: boolean } }>(page);
    expect(s.clips.at(-1)).toMatchObject({ category: 'entity-kept', entityId: 'hat-man' });
    expect(s.explore.light).toBe(true);
    const log = await page.evaluate(() => window.__playtest?.getLog() ?? []);
    expect(log.some((e) => e.numbers['firstSeen'] === true && e.numbers['entity'] === 'hat-man')).toBe(true);
    await expect(page.locator('#debug')).toContainText('drainPerSecond/light');
    await shot(page, 'area-explore');
    await page.locator('[data-testid="debug-light-on"]').uncheck();
  });

  test('house power (spec farmhouse-v2): a wrong fuse is refused, the right one, the breaker, two switches, the drain', async ({ page }) => {
    await openPlaytest(page, '?seed=10');
    await send(page, { type: 'pickCall', areaId: 'vance-farmhouse' });
    await send(page, { type: 'debugJump', phase: 'park' });
    await page.locator('[data-action="park"]').first().click();
    await send(page, { type: 'debugGrantItem', itemId: 'fuse', qty: 1 });
    type House = { meters: { power: number }; inventory: Record<string, number>; explore: { power: { fuseFixed: boolean; breakerOn: boolean; lit: string[] } } };
    expect((await state<House>(page)).meters.power).toBeGreaterThan(0);

    // The Preview refuses a good fuse (the button is off with the kit's reason), and the switches before the breaker.
    await page.locator('[data-testid="house-slot"]').selectOption('1');
    await expect(page.locator('[data-testid="house-fuse"]')).toBeDisabled();
    await expect(page.locator('[data-testid="house-fuse"]')).toContainText('fuse 1 is not the blown one');
    await expect(page.locator('[data-testid="house-switch-kitchen"]')).toContainText('the main breaker is off');
    await page.locator('[data-testid="house-slot"]').selectOption('2');
    await page.locator('[data-testid="house-fuse"]').click();
    await page.locator('[data-testid="house-breaker"]').click();
    await page.locator('[data-testid="house-switch-kitchen"]').click();
    await page.locator('[data-testid="house-switch-bathroom"]').click();
    const s = await state<House>(page);
    expect(s.inventory['fuse']).toBe(0);
    expect(s.explore.power).toEqual({ fuseFixed: true, breakerOn: true, lit: ['kitchen', 'bathroom'] });
    const before = s.meters.power;
    await page.locator('[data-testid="explore-step"]').click();
    expect((await state<House>(page)).meters.power).toBeLessThan(before);
    const log = await page.evaluate(() => window.__playtest?.getLog() ?? []);
    expect(log.some((e) => e.kind === 'meter' && e.numbers['meter'] === 'power' && Number(e.numbers['applied']) < 0)).toBe(true);
    await expect(page.locator('#debug')).toContainText('power');
    await shot(page, 'area-house');
  });

  test('the bag (spec inventory-loot task 19): search with its cost, take all, move a unit, the weight in the debug panel', async ({ page }) => {
    await openPlaytest(page, '?seed=11');
    await send(page, { type: 'pickCall', areaId: 'vance-farmhouse' });
    await send(page, { type: 'debugJump', phase: 'park' });
    await page.locator('[data-action="park"]').first().click();
    type Bag = { inventory: Record<string, number>; bag: { item: string; c: string }[]; explore: { containers: Record<string, unknown[]> } };
    const drawers = page.locator('[data-testid="bag-search-kitchen-drawers"]');
    await expect(drawers).toContainText('2 min, noise +1');
    await drawers.click();
    expect((await state<Bag>(page)).explore.containers['kitchen-drawers']?.length).toBeGreaterThan(0);
    await expect(page.locator('[data-testid="bag-grid-kitchen-drawers"]')).toContainText('knif');
    await page.locator('[data-testid="bag-takeall-kitchen-drawers"]').click();
    expect((await state<Bag>(page)).inventory['knife']).toBe(1);
    // The knife into the right hand by the select boxes.
    const knife = await page.locator('[data-testid="bag-unit"] option', { hasText: 'knife' }).first().getAttribute('value');
    await page.locator('[data-testid="bag-unit"]').selectOption(knife ?? '');
    await page.locator('[data-testid="bag-to"]').selectOption('right-hand');
    await page.locator('[data-testid="bag-move"]').click();
    expect((await state<Bag>(page)).bag.find((p) => p.item === 'knife')?.c).toBe('right-hand');
    await expect(page.locator('#debug')).toContainText('weight');
    await shot(page, 'area-bag');
  });
});

test.describe('export and replay', () => {
  let problems: string[] = [];

  test.beforeEach(({ page }) => {
    problems = watchConsole(page);
  });

  test.afterEach(() => {
    expect(problems, 'console errors and warnings').toEqual([]);
  });

  test('the exported run log replays to the same log', async ({ page }) => {
    await openPlaytest(page, '?seed=1996');
    await send(page, { type: 'pickRider', id: 'del' });
    await send(page, { type: 'buy', key: 'cassette', qty: 1 });
    await send(page, { type: 'pickCall', areaId: 'reyes-maze' });
    await clickRoad(page);
    await page.locator('[data-testid="arrive"]').click();
    await page.locator('[data-action="park"]').first().click();
    await page.locator('[data-testid="record-ordinary"]').click();

    const downloading = page.waitForEvent('download');
    await page.locator('[data-testid="debug-export"]').click();
    const download = await downloading;
    expect(download.suggestedFilename()).toBe('deadair-playtest-seed1996-n1.json');
    const path = await download.path();
    const file = JSON.parse(readFileSync(path, 'utf8')) as { format: number; seed: number; dataHash: string; inputs: unknown[]; snapshots: unknown[]; log: unknown[] };
    expect(file).toMatchObject({ format: 1, seed: 1996 });
    expect(file.inputs.length).toBeGreaterThan(5);
    expect(file.snapshots.length).toBeGreaterThan(3);

    const replayed = await page.evaluate((f) => (window.__playtest as unknown as { replay(x: unknown): unknown }).replay(f), file);
    expect(replayed).toMatchObject({ warnings: [] });
    expect(JSON.stringify((replayed as { log: unknown[] }).log)).toBe(JSON.stringify(file.log));
  });
});

test.describe('extensibility', () => {
  let problems: string[] = [];

  test.beforeEach(({ page }) => {
    problems = watchConsole(page);
  });

  test.afterEach(() => {
    expect(problems, 'console errors and warnings').toEqual([]);
  });

  test('a panel registered for the area slot replaces the stub, and its Commands are recorded', async ({ page }) => {
    await openPlaytest(page, '?seed=9');
    await page.evaluate(() => {
      const api = window.__playtest as unknown as { registerPanel(p: unknown): void };
      api.registerPanel({
        slot: 'area',
        id: 'fake-area',
        mount(el: HTMLElement, ctx: { dispatch(c: unknown): unknown }) {
          const p = document.createElement('p');
          p.textContent = 'FAKE AREA PANEL';
          const b = document.createElement('button');
          b.textContent = 'fake action';
          b.dataset['testid'] = 'fake-area-button';
          b.addEventListener('click', () => ctx.dispatch({ type: 'note', text: 'from the fake area panel' }));
          el.append(p, b);
        },
        render() {},
        unmount() {},
      });
    });
    const log = await page.evaluate(() => window.__playtest?.getLog() ?? []);
    expect(log.at(-1)?.text).toBe('panel for slot area: area-explore replaced by fake-area');
    await send(page, { type: 'debugJump', phase: 'area' });
    await expect(page.locator('[data-panel="fake-area"]')).toContainText('FAKE AREA PANEL');
    await expect(page.locator('[data-panel="area-explore"]')).toHaveCount(0);
    await page.locator('[data-testid="fake-area-button"]').click();
    const inputs = await page.evaluate(() => window.__playtest?.getInputs() ?? []);
    expect(inputs.at(-1)).toEqual({ type: 'note', text: 'from the fake area panel' });
  });
});

test.describe('screenshots', () => {
  test('one screenshot per phase, the standoff and the data-error state', () => {
    const missing = ['dusk', 'drive', 'park', 'area', 'standoff', 'confrontation', 'van', 'sell', 'dawn', 'ended', 'data-error'].filter(
      (n) => !existsSync(`${screenshotsDir}${n}.png`),
    );
    expect(missing).toEqual([]);
  });
});
