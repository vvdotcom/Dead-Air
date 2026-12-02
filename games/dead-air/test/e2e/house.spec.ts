// Smoke test of the farmhouse rules (spec farmhouse-v2): house power, the trail, the tunnel, the body and the key,
// hiding. Numbers and positions come from the data files.
import { expect, test, type Page } from '@playwright/test';
import type { LightPool, LitOnlyPatch } from '../../../../packages/horror-kit/src/index.ts';
import { area, areaData, gameData, hotspotX, openArea, screenshotsDir, walkTo, watchConsole } from './helpers.ts';
import { background, canvasShot, differences, theme } from './palette-shot.ts';

const farm = areaData.areas.find((a) => a.id === gameData.explore.start.call);
const room = (id: string) => farm?.rooms?.find((r) => r.id === id);
const exitOf = (from: string, to: string) => room(from)?.exits.find((e) => e.to === to && e.kind !== undefined);
const labels = gameData.explore.labels;
const power = (farm as unknown as { power: { panel: string; fuse: { blown: number; slots: number } }; sfx: Record<string, string> }).power;
const sfxKeys = (farm as unknown as { sfx: Record<string, string> }).sfx;
const cordSfx = (farm as unknown as { interactables: { id: string; sfx?: string }[] }).interactables.find((i) => i.id === 'cord-bathroom')?.sfx ?? '';

const sfx = async (page: Page): Promise<Record<string, number>> => page.evaluate(() => window.__deadair?.sfx() ?? {});
const pools = async (page: Page): Promise<number> => (await page.evaluate(() => window.__deadair?.camcorder()))?.pools ?? -1;

/** Takes an exit: walk to its x and press its key. */
async function take(page: Page, from: string, to: string, key: string): Promise<void> {
  await walkTo(page, exitOf(from, to)?.x ?? 0);
  await page.keyboard.press(key);
  await expect.poll(async () => (await area(page)).room).toBe(to);
}

/** From the porch: the spare fuse in the kitchen, then down to the cellar panel. */
async function fuseToPanel(page: Page): Promise<void> {
  await walkTo(page, hotspotX('spare-fuse'));
  await expect.poll(async () => (await area(page)).hotspotPrompt).toBe(`E ${labels['take']}`);
  await page.keyboard.press('e');
  await expect.poll(async () => (await area(page)).inventory['fuse']).toBe(1);
  await take(page, 'living', 'cellar', 's');
  await walkTo(page, hotspotX(power.panel), false);
}

const fuseKey = async (page: Page): Promise<string> => String((await area(page)).carried.findIndex((c) => c.item === 'fuse') + 1);

test('power: the fuse into the blown slot (a good one is refused), the breaker, room switches, the hum and the cord', async ({ page }) => {
  const problems = watchConsole(page);
  await openArea(page);
  expect((await area(page)).power).toMatchObject({ fuseFixed: false, breakerOn: false, lit: [], humming: false });
  await fuseToPanel(page);

  // The fuse's key at the panel opens its close-up and asks which fuse.
  await page.keyboard.press(await fuseKey(page));
  await expect.poll(async () => (await area(page)).inspect).toBe('inspect_fusebox_live.png');
  expect((await area(page)).caption).toBe(labels['whichFuse']);
  // A good fuse: nothing happens, the spare is kept.
  const good = power.fuse.blown === 1 ? 2 : 1;
  await page.keyboard.press(String(good));
  await expect.poll(async () => (await area(page)).caption).toBe(labels['cantUse']);
  let a = await area(page);
  expect(a.inspect).toBeNull();
  expect(a.inventory['fuse']).toBe(1);
  expect(a.power.fuseFixed).toBe(false);
  // The blown one (the tape's): the fuse goes in with its sound, and the panel's prompt is the breaker.
  const fuses = (await sfx(page))[sfxKeys['fuseIn'] ?? ''] ?? 0;
  await page.keyboard.press(await fuseKey(page));
  await page.keyboard.press(String(power.fuse.blown));
  await expect.poll(async () => (await area(page)).power.fuseFixed).toBe(true);
  a = await area(page);
  expect(a.inventory['fuse'] ?? 0).toBe(0);
  expect((await sfx(page))[sfxKeys['fuseIn'] ?? '']).toBe(fuses + 1);
  await expect.poll(async () => (await area(page)).hotspotPrompt).toBe(`E ${labels['breaker']}`);
  await page.keyboard.press('e');
  await expect.poll(async () => (await area(page)).power.breakerOn).toBe(true);
  await expect.poll(async () => (await area(page)).hotspotPrompt).toBe(`E ${labels['look']}`);

  // The kitchen switch: one more pool on the main screen, the hum starts, the power drains.
  await take(page, 'cellar', 'living', 'w');
  const pools0 = await pools(page);
  await walkTo(page, hotspotX('switch-kitchen'), false);
  await expect.poll(async () => (await area(page)).hotspotPrompt).toBe(`E ${labels['use']}`);
  await page.keyboard.press('e');
  await expect.poll(async () => (await area(page)).power.lit).toEqual(['kitchen']);
  expect(await pools(page)).toBe(pools0 + 1);
  expect((await area(page)).power.humming).toBe(true);
  expect((await area(page)).events['powerChanged']).toBeGreaterThanOrEqual(3);
  const level = (await area(page)).power.level;
  await expect.poll(async () => (await area(page)).power.level, { timeout: 5_000 }).toBeLessThan(level);
  await page.screenshot({ path: `${screenshotsDir}area-power.png` });

  // The bathroom pull cord: its sound; pulled again, the room is dark.
  await take(page, 'living', 'hall', 'w');
  const cords = (await sfx(page))[cordSfx] ?? 0;
  await walkTo(page, hotspotX('cord-bathroom'), false);
  await expect.poll(async () => (await area(page)).hotspotPrompt).toBe(`E ${labels['use']}`);
  await page.keyboard.press('e');
  await expect.poll(async () => (await area(page)).power.lit).toEqual(['kitchen', 'bathroom']);
  expect((await sfx(page))[cordSfx]).toBe(cords + 1);
  await page.keyboard.press('e');
  await expect.poll(async () => (await area(page)).power.lit).toEqual(['kitchen']);
  expect(problems).toEqual([]);
});

test('the blood trail: hidden live in the dark, shown in the camera light, always on tape (kit reference)', async ({ page }) => {
  const problems = watchConsole(page);
  await openArea(page, '?fx=off');
  const living = room('living');
  const [lx = 0, ly = 0, lw = 0, lh = 0] = living?.rect ?? [];
  const floor = living?.floor ?? 0;
  // Into the living room, facing left (towards the cellar stair), short of the front door.
  await walkTo(page, lx + lw - 10, false);
  let a = await area(page);
  expect(a).toMatchObject({ room: 'living', facing: 'left' });
  const keys = Object.keys(theme.palette);
  const trail = (farm as unknown as { litOnly: { room: string; rect: number[]; colours: string[]; hidden: string }[] }).litOnly;
  const patches = (cone: boolean): LitOnlyPatch[] =>
    trail.filter((t) => ['living', 'cellar'].includes(t.room)).map((t) => ({ rect: t.rect, colours: t.colours.map((k) => keys.indexOf(k)), hidden: keys.indexOf(t.hidden), lit: false, cone: cone && t.room === 'living' }));
  const line = trail.find((t) => t.room === 'living')?.rect ?? [0, 0, 0, 0];
  // The floor line left of the player's sprite.
  const region = [line[0] ?? 0, line[1] ?? 0, a.x - 40 - (line[0] ?? 0), line[3] ?? 0] as const;
  const porch = (farm as unknown as { lights: LightPool[] }).lights;
  const opts = { view: 'live' as const, mono: gameData.camcorder.liveMono === true, scanlinePeriod: gameData.camcorder.scanlines.period, scrollX: 0, scrollY: 0 };
  const src = background('bg_farm.png');

  let shot = await canvasShot(page, `${screenshotsDir}area-trail-dark.png`);
  let d = differences(shot, src, region, porch, { ...opts, litOnly: patches(true) });
  expect(d.count, d.first.join(' ')).toBe(0);
  expect(differences(shot, src, region, porch, opts).count, 'the dark hides the trail').toBeGreaterThan(0);

  await page.keyboard.press('f');
  await expect.poll(async () => (await area(page)).light).toBe(true);
  a = await area(page);
  const lens = { x: a.x - (gameData.player.lens[0] ?? 0), y: floor + (gameData.player.lens[1] ?? 0) };
  const light = gameData.explore.cameraLight as unknown as { ramp: 'LIGHT'; strip: number; halfAngleDeg: number; length: number };
  const cone: LightPool = { ramp: light.ramp, strip: light.strip, cone: { x: lens.x, y: lens.y, angleDeg: 180, halfAngleDeg: light.halfAngleDeg, length: light.length }, clip: [lx, ly, lw, lh] };
  shot = await canvasShot(page, `${screenshotsDir}area-trail-lit.png`);
  d = differences(shot, src, region, [...porch, cone], { ...opts, litOnly: patches(true) });
  expect(d.count, d.first.join(' ')).toBe(0);
  expect(differences(shot, src, region, [...porch, cone], { ...opts, litOnly: patches(false) }).count, 'the light shows the trail').toBeGreaterThan(0);

  // Tape view: the trail as drawn.
  await page.keyboard.press('t');
  await expect.poll(async () => (await page.evaluate(() => window.__deadair?.camcorder()))?.view).toBe('tape');
  shot = await canvasShot(page);
  d = differences(shot, background('bg_farm_tape.png'), region, [...porch, cone], { ...opts, view: 'tape', litOnly: patches(true) });
  expect(d.count, d.first.join(' ')).toBe(0);
  await page.keyboard.press('t');
  await page.keyboard.press('f');
  expect(problems).toEqual([]);
});

test('the tunnel: through the hole in the cellar wall, live and tape, to the black end and back', async ({ page }) => {
  const problems = watchConsole(page);
  await openArea(page);
  await take(page, 'living', 'cellar', 's');
  const hole = exitOf('cellar', 'tunnel');
  await walkTo(page, hole?.x ?? 0, false);
  await expect.poll(async () => (await area(page)).exitPrompt).toBe(`E ${labels[hole?.label ?? ''] ?? ''}`);
  await page.keyboard.press('e');
  await expect.poll(async () => (await area(page)).screen).toBe('tunnel');
  let a = await area(page);
  expect(a).toMatchObject({ room: 'tunnel', x: hole?.landing, ambienceKey: null });
  expect((await page.evaluate(() => window.__deadair?.camcorder()))?.background).toBe('bg_tunnel.png');

  // Deep into the tunnel, short of the black end (walking into it opens the Hat Man fight, spec combat: fight.spec.ts).
  const tunnel = room('tunnel');
  const half = Math.ceil((gameData.player.figure[2] ?? 0) / 2);
  const end = (tunnel?.walk?.[1] ?? 0) - half - gameData.explore.reachPx - 12;
  await walkTo(page, end, false);
  // walkTo lets go within 4 px of the target (helpers.ts), so that is how deep the feet get.
  await expect.poll(async () => (await area(page)).x).toBeGreaterThanOrEqual(end - 4);
  expect(await page.evaluate(() => window.__deadair?.fight() ?? null)).toBeNull();
  await page.screenshot({ path: `${screenshotsDir}area-tunnel.png` });
  await page.keyboard.press('t');
  await expect.poll(async () => (await page.evaluate(() => window.__deadair?.camcorder()))?.background).toBe('bg_tunnel_tape.png');
  await page.screenshot({ path: `${screenshotsDir}area-tunnel-tape.png` });
  await page.keyboard.press('t');

  // Back to the hole.
  const back = exitOf('tunnel', 'cellar');
  await walkTo(page, (tunnel?.walk?.[0] ?? 0) + half);
  await expect.poll(async () => (await area(page)).exitPrompt).toBe(`E ${labels[back?.label ?? ''] ?? ''}`);
  await page.keyboard.press('e');
  await expect.poll(async () => (await area(page)).screen).toBe('main');
  a = await area(page);
  expect(a).toMatchObject({ room: 'cellar', x: back?.landing });

  // The tunnel's textures go with the area (performance.md rule 1).
  await page.keyboard.press('F2');
  await page.waitForFunction(() => window.__deadair?.scene() === 'sandbox' && window.__deadair.ready());
  expect(await page.evaluate(() => ['bg_tunnel', 'bg_tunnel_tape'].map((k) => window.__deadair?.textureExists(k)))).toEqual([false, false]);
  expect(problems).toEqual([]);
});

test('the body and the key: searching the body finds the key, hall door 4 unlocks, the closet and back', async ({ page }) => {
  const problems = watchConsole(page);
  await openArea(page);
  const door = room('hall')?.exits.find((e) => e.key !== undefined);
  const items = farm as unknown as { interactables: { id: string; inspectText?: { live: string } }[] };
  const text = items.interactables.find((i) => i.id === 'the-body')?.inspectText?.live ?? '';

  // Upstairs first: the door is LOCKED without the key.
  await take(page, 'living', 'hall', 'w');
  await walkTo(page, door?.x ?? 0, false);
  await expect.poll(async () => (await area(page)).exitPrompt).toBe(labels['locked']);
  await page.keyboard.press('e');
  expect((await area(page)).room).toBe('hall');

  // Down to the cellar: searching the body (Nerve 1) opens the bag with the body on the right; G takes the key.
  await take(page, 'hall', 'living', 's');
  await take(page, 'living', 'cellar', 's');
  await walkTo(page, hotspotX('the-body'), false);
  // The cost first (spec inventory-loot task 11): the body's minutes and its Nerve.
  await expect.poll(async () => (await area(page)).hotspotPrompt).toBe(`E ${labels['search']} 2 MIN NERVE -1`);
  const nerve = (await page.evaluate(() => window.__deadair?.run()))?.nerve ?? 0;
  await page.keyboard.press('e');
  await expect.poll(async () => (await area(page)).bag.container).toBe('the-body');
  let a = await area(page);
  expect(a.bag.containers['the-body']?.map((p) => p.item)).toContain('house-key');
  expect(a.searched).toEqual(['the-body']);
  expect((await page.evaluate(() => window.__deadair?.run()))?.nerve ?? 0).toBeLessThanOrEqual(nerve - 1);
  expect(a.log.some((e) => e.text.startsWith('searched the-body'))).toBe(true);
  expect(text.length).toBeGreaterThan(0);
  await page.screenshot({ path: `${screenshotsDir}area-body.png` });
  await page.screenshot({ path: `${screenshotsDir}loot-body.png` });
  await page.keyboard.press('g');
  await expect.poll(async () => (await area(page)).inventory['house-key']).toBe(1);
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await area(page)).bag.open).toBe(false);

  // Back up: UNLOCK, then the door opens into the closet, and back to the hall.
  await take(page, 'cellar', 'living', 'w');
  await take(page, 'living', 'hall', 'w');
  await walkTo(page, door?.x ?? 0, false);
  await expect.poll(async () => (await area(page)).exitPrompt).toBe(`E ${labels['unlock']}`);
  await page.keyboard.press('e');
  await expect.poll(async () => (await area(page)).unlocked).toContain(door?.requires ?? '');
  expect((await area(page)).events['exitUnlocked']).toBe(1);
  await expect.poll(async () => (await area(page)).exitPrompt).toBe(`E ${labels['door']}`);
  await page.keyboard.press('e');
  await expect.poll(async () => (await area(page)).screen).toBe('closet');
  a = await area(page);
  expect(a).toMatchObject({ room: 'closet', x: door?.landing });
  expect((await page.evaluate(() => window.__deadair?.camcorder()))?.background).toBe('bg_closet.png');
  await page.screenshot({ path: `${screenshotsDir}area-closet.png` });
  const back = room('closet')?.exits[0];
  await expect.poll(async () => (await area(page)).exitPrompt).toBe(`E ${labels['door']}`);
  await page.keyboard.press('e');
  await expect.poll(async () => (await area(page)).room).toBe('hall');
  expect((await area(page)).x).toBe(back?.landing);
  expect(problems).toEqual([]);
});

test('hide: hold E under the bed, hidden and still, noise and nerve fall; release to come out where you hid', async ({ page }) => {
  const problems = watchConsole(page);
  await openArea(page);
  await take(page, 'living', 'hall', 'w');
  await walkTo(page, hotspotX('under-the-bed'));
  await expect.poll(async () => (await area(page)).hotspotPrompt).toBe(`E ${labels['hide']}`);
  const x = (await area(page)).x;
  const before = await page.evaluate(() => window.__deadair?.run());
  const noise0 = (await area(page)).noise;
  await page.keyboard.down('e');
  await expect.poll(async () => (await area(page)).hiding, { timeout: 5000 }).toBe('under-the-bed');
  expect((await area(page)).events['hidden']).toBe(1);
  // Can't walk while hidden.
  await page.keyboard.down('d');
  await expect.poll(async () => (await page.evaluate(() => window.__deadair?.run()))?.clockSec ?? 0, { timeout: 8000 }).toBeGreaterThanOrEqual((before?.clockSec ?? 0) + 2 * gameData.clock.gameSecondsPerRealSecond);
  await page.keyboard.up('d');
  const a = await area(page);
  expect(a.x).toBe(x);
  expect(a.viewfinder).toBeDefined();
  expect(a.noise).toBeLessThanOrEqual(noise0);
  expect((await page.evaluate(() => window.__deadair?.run()))?.nerve ?? 99).toBeLessThan(before?.nerve ?? 0);
  await page.screenshot({ path: `${screenshotsDir}area-hide.png` });
  await page.keyboard.up('e');
  await expect.poll(async () => (await area(page)).hiding, { timeout: 5000 }).toBeNull();
  expect((await area(page)).events['hidden']).toBe(2);
  expect((await area(page)).x).toBe(x);
  expect((await area(page)).log.filter((e) => e.numbers['hidden'] !== undefined).map((e) => e.numbers['hidden'])).toEqual([true, false]);
  expect(problems).toEqual([]);
});
