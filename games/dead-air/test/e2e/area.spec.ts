// Smoke test of the Area scene (spec exploration): boot to the farmhouse porch, walk and run, stairs and the ladder, the
// van and back, F2 to the Sandbox. Numbers come from the data files.
import { expect, test, type Page } from '@playwright/test';
import type { LightPool } from '../../../../packages/horror-kit/src/index.ts';
import { area, areaData, fleeFight, gameData, hotspotX, openArea, screenshotsDir, walkTo, watchConsole } from './helpers.ts';
import { background, canvasShot, differences } from './palette-shot.ts';

const farm = areaData.areas.find((a) => a.id === gameData.explore.start.call);
const room = (id: string) => farm?.rooms?.find((r) => r.id === id);
const exitOf = (from: string, to: string | undefined, kind?: string) => room(from)?.exits.find((e) => (to === undefined ? e.kind === kind : e.to === to && e.kind !== undefined));

test('boots to the farmhouse: porch, walk and run, stairs, ladder to the attic, van and back, F2', async ({ page }) => {
  const problems = watchConsole(page);
  await openArea(page);
  const parking = farm?.parking?.find((p) => p.id === gameData.explore.start.parking);

  let a = await area(page);
  expect(a).toMatchObject({ room: farm?.entry?.room, x: farm?.entry?.x, facing: farm?.entry?.facing, screen: 'main', card: null });
  const run0 = await page.evaluate(() => window.__deadair?.run());
  expect(run0?.phase).toBe('area');
  // The walk from the van is area time (Req 3.5): the clock has run the parking walk.
  expect(run0?.clockSec).toBe((parking?.walkSeconds ?? 0) * gameData.clock.gameSecondsPerRealSecond);
  expect(a.log.find((e) => e.text.startsWith('walk in from the van'))).toBeDefined();

  // Into the living room through the front door (a passage), running.
  const stairsUp = exitOf('living', 'hall');
  await page.keyboard.down('Shift');
  await page.keyboard.down('a');
  await expect.poll(async () => (await area(page)).gait, { intervals: [20] }).toBe('run');
  await page.keyboard.up('a');
  await page.keyboard.up('Shift');
  await walkTo(page, stairsUp?.x ?? 0);
  a = await area(page);
  expect(a.room).toBe('living');
  expect(a.events['roomEntered']).toBeGreaterThanOrEqual(1);
  await expect.poll(async () => (await area(page)).exitPrompt).toBe(`W ${gameData.explore.labels['up']}`);
  expect(a.props).toContain('doorway-stairs-up');
  await page.screenshot({ path: `${screenshotsDir}area-live.png` });

  // Up the stairs to the hall, and down again.
  await page.keyboard.press('w');
  await expect.poll(async () => (await area(page)).room).toBe('hall');
  expect((await area(page)).x).toBe(stairsUp?.landing);
  await expect.poll(async () => (await area(page)).exitPrompt).toBe(`S ${gameData.explore.labels['down']}`);
  await page.keyboard.press('s');
  await expect.poll(async () => (await area(page)).room).toBe('living');
  await page.keyboard.press('w');
  await expect.poll(async () => (await area(page)).room).toBe('hall');

  // The ladder to the attic: its own screen and ambience.
  const ladder = exitOf('hall', 'attic');
  await walkTo(page, ladder?.x ?? 0);
  await page.keyboard.press('w');
  await expect.poll(async () => (await area(page)).screen).toBe('attic');
  a = await area(page);
  expect(a.room).toBe('attic');
  expect((await page.evaluate(() => window.__deadair?.camcorder()))?.background).toBe('bg_attic.png');
  await expect.poll(async () => (await area(page)).ambienceKey).toBe('amb_attic');
  await page.screenshot({ path: `${screenshotsDir}area-attic.png` });
  await page.keyboard.press('s');
  await expect.poll(async () => (await area(page)).screen).toBe('main');
  expect((await area(page)).ambienceKey).toBe('amb_farmhouse');

  // Back down: coming into the living room from inside the house, the gnome knocks (spec standoff Req 6.1).
  await walkTo(page, exitOf('hall', 'living')?.x ?? 0);
  await page.keyboard.press('s');
  await expect.poll(async () => (await area(page)).room).toBe('living');
  expect((await area(page)).armed).toEqual(['front-door']);
  // Out to the porch while they knock: the standoff opens at the door; back off (they follow you).
  // Spec combat: the gnome is fought now; flee from it (it follows you).
  await page.keyboard.down('d');
  await page.waitForFunction(() => window.__deadair?.scene() === 'fight', null, { timeout: 15_000 });
  await page.keyboard.up('d');
  await fleeFight(page);
  expect((await area(page)).flags.following).toEqual(['dark-gnome']);
  const van = exitOf('porch', undefined, 'van');
  // The van exit sits at the porch's yard edge, past the end of the walk span: stop within reach of it.
  await walkTo(page, (van?.x ?? 0) - gameData.explore.reachPx + 8);
  await expect.poll(async () => (await area(page)).exitPrompt).toBe(`TAB ${gameData.explore.labels['van']}`);
  await page.keyboard.press('Tab');
  await expect.poll(async () => (await page.evaluate(() => window.__deadair?.run()))?.phase).toBe('van');
  // Parked near: it comes to the van too (once a night); flee again, then the van card.
  await fleeFight(page);
  expect((await area(page)).card).toBe(gameData.explore.labels['inVan']);
  await page.keyboard.press('Tab');
  await expect.poll(async () => (await page.evaluate(() => window.__deadair?.run()))?.phase).toBe('area');
  expect((await area(page)).room).toBe('porch');

  // F2: the Sandbox, and back.
  await page.keyboard.press('F2');
  await expect.poll(() => page.evaluate(() => window.__deadair?.scene())).toBe('sandbox');
  // The area's own files are gone with it (performance.md rule 1).
  await expect.poll(() => page.evaluate(() => window.__deadair?.ready())).toBe(true);
  expect(await page.evaluate(() => ['bg_attic', 'bg_attic_tape', 'hat-man', 'props', 'standoff-dark-gnome'].map((k) => window.__deadair?.textureExists(k)))).toEqual([false, false, false, false, false]);
  await page.keyboard.press('F2');
  await expect.poll(() => page.evaluate(() => window.__deadair?.scene() === 'area' && window.__deadair.ready())).toBe(true);
  expect(problems).toEqual([]);
});

/** From the porch up to the bedroom, facing right (towards the Hat Man's placement). */
async function toBedroom(page: Page, x: number): Promise<void> {
  await walkTo(page, exitOf('living', 'hall')?.x ?? 0);
  await page.keyboard.press('w');
  await expect.poll(async () => (await area(page)).room).toBe('hall');
  await walkTo(page, x);
  await expect.poll(async () => (await area(page)).room).toBe('bedroom');
}

test('the camcorder in the area: viewfinder, the Hat Man on tape, Q and walking backwards, the camera light', async ({ page }) => {
  const problems = watchConsole(page);
  await openArea(page, '?fx=off');
  const bedroom = room('bedroom');
  const x = (bedroom?.rect?.[0] ?? 0) + 30;
  await toBedroom(page, x);
  let a = await area(page);
  expect(a.facing).toBe('right');
  const floor = bedroom?.floor ?? 0;
  const lens = { x: a.x + (gameData.player.lens[0] ?? 0), y: floor + (gameData.player.lens[1] ?? 0) };
  // The viewfinder starts at the lens, points right and is clipped to the bedroom (Req 5.1).
  const [bx = 0, by = 0, bw = 0, bh = 0] = bedroom?.rect ?? [];
  const top = Math.max(by, lens.y - Math.floor(gameData.explore.viewfinder.height / 2));
  expect(a.viewfinder).toEqual([lens.x, top, Math.min(lens.x + gameData.explore.viewfinder.width, bx + bw) - lens.x, Math.min(lens.y + gameData.explore.viewfinder.height / 2, by + bh) - top]);
  expect(a.framed).toEqual(['hat-man']);
  expect(a.entitiesVisible).toEqual([]);
  // The drawn corners keep one fixed size (the human, 10 Nov 2026), whatever the room clips off.
  const frame = gameData.explore.viewfinder.frame;
  expect(a.viewfinderFrame.slice(2)).toEqual([frame.width, frame.height]);

  // The camera light: one more pool, clipped to the room (the canvas equals the kit reference with the clip).
  const pools0 = (await page.evaluate(() => window.__deadair?.camcorder()))?.pools ?? 0;
  await page.keyboard.press('f');
  await expect.poll(async () => (await page.evaluate(() => window.__deadair?.camcorder()))?.pools).toBe(pools0 + 1);
  expect((await area(page)).light).toBe(true);
  const light = gameData.explore.cameraLight as unknown as { ramp: 'LIGHT'; strip: number; halfAngleDeg: number; length: number };
  const cone: LightPool = { ramp: light.ramp, strip: light.strip, cone: { x: lens.x, y: lens.y, angleDeg: 0, halfAngleDeg: light.halfAngleDeg, length: light.length }, clip: [bx, by, bw, bh] };
  const porch = (areaData.areas.find((r) => r.id === farm?.id) as unknown as { lights: LightPool[] }).lights;
  const shot = await canvasShot(page, `${screenshotsDir}area-light.png`);
  const opts = { view: 'live' as const, mono: gameData.camcorder.liveMono === true, scanlinePeriod: gameData.camcorder.scanlines.period, scrollX: 0, scrollY: 0 };
  // Right of the bedroom wall, where the cone would reach without its clip; and inside the room, right of the corners.
  const outside = [bx + bw + 2, lens.y - 20, 1278 - (bx + bw + 2), 40] as const;
  const inside = [lens.x + 16, lens.y - 20, 100, 40] as const;
  const src = background('bg_farm.png');
  for (const region of [outside, inside]) {
    const d = differences(shot, src, region, [...porch, cone], opts);
    expect(d.count, d.first.join(' ')).toBe(0);
  }
  const { clip: _clip, ...unclipped } = cone;
  expect(differences(shot, src, outside, [...porch, unclipped as LightPool], opts).count).toBeGreaterThan(0);

  // Its drain: light per step (a step counts the light if it was on for half of it).
  const r0 = await page.evaluate(() => window.__deadair?.run());
  await page.waitForTimeout(2200);
  const r1 = await page.evaluate(() => window.__deadair?.run());
  const steps = ((r1?.clockSec ?? 0) - (r0?.clockSec ?? 0)) / gameData.clock.gameSecondsPerRealSecond;
  const drop = (r0?.battery ?? 0) - (r1?.battery ?? 0);
  expect(steps).toBeGreaterThanOrEqual(2);
  expect(drop).toBeCloseTo(steps * gameData.meters.battery.drainPerSecond.light, 6);

  // Recording the Hat Man: invisible live, on tape he is there, so the clip keeps an entity.
  await page.keyboard.down('r');
  await page.waitForTimeout(2600);
  await page.keyboard.up('r');
  await expect.poll(async () => (await area(page)).clipCategories).toContain('entity-kept');
  a = await area(page);
  expect(a.events['entitySeenOnTape']).toBeGreaterThanOrEqual(1);
  expect(a.events['entityFramed']).toBeGreaterThanOrEqual(2);

  // Q turns round while recording; walking away from the facing walks backwards with REC still lit.
  await page.keyboard.down('r');
  await page.keyboard.press('q');
  await expect.poll(async () => (await area(page)).facing).toBe('left');
  await page.keyboard.down('d');
  await expect.poll(async () => (await area(page)).role).toBe('walkRecordBack');
  expect((await page.evaluate(() => window.__deadair?.player()))?.anim).toBe(gameData.player.anims['walkRecordBack']);
  expect((await page.evaluate(() => window.__deadair?.camcorder()))?.recording).toBe(true);
  await page.keyboard.up('d');
  await page.keyboard.up('r');

  // Tape view (dev key T) shows him.
  await page.keyboard.press('t');
  await expect.poll(async () => (await area(page)).entitiesVisible).toEqual(['hat-man']);
  await page.screenshot({ path: `${screenshotsDir}area-tape.png` });
  await page.keyboard.press('t');
  await page.keyboard.press('f');
  await expect.poll(async () => (await area(page)).light).toBe(false);
  expect(problems).toEqual([]);
});

test('hotspots: a caption, the spare fuse into the carried strip, the fuse box close-up, an item used on it', async ({ page }) => {
  const problems = watchConsole(page);
  await openArea(page);
  // The porch is a signal spot (1 bar), the rest of the house is a dead zone.
  await expect.poll(async () => (await page.evaluate(() => window.__deadair?.camcorder()))?.osd.signalText).toBe('1 BARS');

  // The kitchen clock: a caption with its live state.
  await walkTo(page, hotspotX('kitchen-clock'));
  await expect.poll(async () => (await area(page)).room).toBe('kitchen');
  await expect.poll(async () => (await area(page)).hotspotPrompt).toBe(`E ${gameData.explore.labels['look']}`);
  await page.keyboard.press('e');
  await expect.poll(async () => (await area(page)).caption).toBe('STOPPED AT 3:17');
  expect((await area(page)).events['interacted']).toBe(1);

  // The spare fuse: taken into the carried strip; it leaves the counter.
  await walkTo(page, hotspotX('spare-fuse'));
  await expect.poll(async () => (await area(page)).hotspotPrompt).toBe(`E ${gameData.explore.labels['take']}`);
  expect((await area(page)).pickupsVisible).toEqual(['spare-fuse']);
  await page.keyboard.press('e');
  // The slice also carries the standoff items it bought (spec standoff D22).
  await expect.poll(async () => (await area(page)).carried).toContainEqual({ item: 'fuse', count: 1 });
  let a = await area(page);
  expect(a).toMatchObject({ carriedVisible: true, pickupsVisible: [], taken: ['spare-fuse'] });
  await page.screenshot({ path: `${screenshotsDir}area-carried.png` });

  // Down the cellar stairs (where the art draws them, from the living room); the player is cut at the cellar ceiling.
  const down = exitOf('living', 'cellar');
  await walkTo(page, down?.x ?? 0);
  await page.keyboard.press('s');
  await expect.poll(async () => (await area(page)).room).toBe('cellar');
  expect((await area(page)).crop).toBeGreaterThan(0);
  await walkTo(page, hotspotX('fuse-box'));
  await expect.poll(async () => (await area(page)).hotspotPrompt).toBe(`E ${gameData.explore.labels['look']}`);

  // The fuse box close-up: live image live, tape image in tape view; the player can't walk while it is open.
  await page.keyboard.press('e');
  await expect.poll(async () => (await area(page)).inspect).toBe('inspect_fusebox_live.png');
  const x0 = (await area(page)).x;
  await page.keyboard.down('d');
  await page.waitForTimeout(300);
  await page.keyboard.up('d');
  expect((await area(page)).x).toBe(x0);
  // The camcorder's LIVE label and battery stay off the close-up (spec standoff Req 11).
  expect((await page.evaluate(() => window.__deadair?.camcorder()))?.osdHidden).toEqual(gameData.explore.inspect.hideOsd);
  await page.screenshot({ path: `${screenshotsDir}area-inspect.png` });
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await area(page)).inspect).toBeNull();
  expect((await page.evaluate(() => window.__deadair?.camcorder()))?.osdHidden).toEqual([]);
  await page.keyboard.press('t');
  await page.keyboard.press('e');
  await expect.poll(async () => (await area(page)).inspect).toBe('inspect_fusebox_tape.png');
  await page.keyboard.press('e');
  await page.keyboard.press('t');

  // The fuse's number key at the panel opens its close-up and asks which fuse (spec farmhouse-v2 Req 4.2; the rest of
  // the power chain is in house.spec.ts); Esc puts the fuse back in the pocket.
  const fuseKey = String((await area(page)).carried.findIndex((c) => c.item === 'fuse') + 1);
  await page.keyboard.press(fuseKey);
  await expect.poll(async () => (await area(page)).inspect).toBe('inspect_fusebox_live.png');
  expect((await area(page)).caption).toBe(gameData.explore.labels['whichFuse']);
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await area(page)).inspect).toBeNull();
  a = await area(page);
  expect(a.inventory['fuse']).toBe(1);
  expect(a.events['itemUsed'] ?? 0).toBe(0);
  expect(problems).toEqual([]);
});
