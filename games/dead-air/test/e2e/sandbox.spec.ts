// Smoke test: the game boots to the Sandbox, the player walks on D, F9 switches the scale mode, and the console stays
// clean (workspace Req 11.2–11.3, 2.14).
import { expect, test } from '@playwright/test';
import { gameData, openSandbox, screenshotsDir, watchConsole } from './helpers.ts';
import { background, canvasShot, differences, monoColours, offColours, paletteColours } from './palette-shot.ts';

test('boots to the Sandbox, walks on D, F9 toggles the scale mode, console clean', async ({ page }) => {
  const problems = watchConsole(page);
  await openSandbox(page);

  const fit = await page.evaluate(() => window.__deadair?.fit());
  expect(fit).toEqual({ mode: 'integer', deviceScale: 1, integer: true, cssWidth: 1280, cssHeight: 720, cssLeft: 0, cssTop: 0 });
  expect(await page.evaluate(() => window.__deadair?.camera()?.roundPixels)).toBe(true);
  expect(await page.evaluate(() => window.__deadair?.errors())).toEqual([]);

  expect(await page.evaluate(() => window.__deadair?.ambience())).toBe('none');
  const start = await page.evaluate(() => window.__deadair?.player());
  expect(start?.anim).toBe(gameData.player.anims['idle']);
  const x0 = start?.x ?? 0;

  await page.keyboard.down('d');
  await page.waitForTimeout(500);
  expect((await page.evaluate(() => window.__deadair?.player()))?.anim).toBe(gameData.player.anims['walk']);
  await page.waitForTimeout(500);
  await page.keyboard.up('d');
  const x1 = (await page.evaluate(() => window.__deadair?.player()))?.x ?? 0;
  expect(x1 - x0).toBeGreaterThanOrEqual(0.5 * gameData.player.walkPxPerSecond);
  expect(Number.isInteger(x1)).toBe(true);

  // D was the first key press, so the ambience loop has started (after the audio unlock).
  await expect.poll(() => page.evaluate(() => window.__deadair?.ambience()), { timeout: 5000 }).toBe('playing');

  // Phaser handles queued key events on its next frame, so poll.
  const mode = (): Promise<string | undefined> => page.evaluate(() => window.__deadair?.fit()?.mode);
  await page.keyboard.press('F9');
  await expect.poll(mode).toBe('fill');
  await page.keyboard.press('F9');
  await expect.poll(mode).toBe('integer');

  await page.screenshot({ path: `${screenshotsDir}sandbox.png` });
  expect(problems).toEqual([]);
});

test('the camcorder filter: live is mono only with the B/W setting, tape keeps colour, both match the kit reference renderer', async ({ page }) => {
  const problems = watchConsole(page);
  await openSandbox(page, '?fx=off');
  const view = (): Promise<string | undefined> => page.evaluate(() => window.__deadair?.camcorder()?.view);
  expect(await view()).toBe('live');
  const first = gameData.sandbox.backgrounds[0];
  const src = background(first?.live ?? '');
  // The left strip holds no sprites (the van and the player stand right of it); rows 90-629 are clear of the OSD.
  const strip = [0, 90, 340, 540] as const;
  const opts = { view: 'live' as const, mono: gameData.camcorder.liveMono === true, scanlinePeriod: gameData.camcorder.scanlines.period, scrollX: 0, scrollY: 0 };

  const live = await canvasShot(page, `${screenshotsDir}sandbox-live.png`);
  const bounds = (await page.evaluate(() => window.__deadair?.camcorder()?.osdBounds)) ?? [];
  expect(offColours(live, paletteColours).count).toBe(0);
  if (opts.mono) {
    const offMono = offColours(live, monoColours, bounds);
    expect(offMono.count, offMono.first.join(' ')).toBe(0);
  }
  const pools = first?.lights ?? [];
  expect(await page.evaluate(() => window.__deadair?.camcorder()?.pools)).toBe(pools.length);
  const liveDiff = differences(live, src, strip, pools, opts);
  expect(liveDiff.count, liveDiff.first.join(' ')).toBe(0);
  // Right of the player: the end of the van headlight pool.
  const right = [882, 90, 398, 490] as const;
  const poolDiff = differences(live, src, right, pools, opts);
  expect(poolDiff.count, poolDiff.first.join(' ')).toBe(0);

  await page.keyboard.press('t');
  await expect.poll(view).toBe('tape');
  const tape = await canvasShot(page, `${screenshotsDir}sandbox-tape.png`);
  const offPalette = offColours(tape, paletteColours);
  expect(offPalette.count, offPalette.first.join(' ')).toBe(0);
  const tapeDiff = differences(tape, src, strip, pools, { ...opts, view: 'tape' });
  expect(tapeDiff.count, tapeDiff.first.join(' ')).toBe(0);

  await page.keyboard.press('t');
  await expect.poll(view).toBe('live');
  expect(problems).toEqual([]);
});

test('B cycles the Sandbox backgrounds with their pools and tape images, and unloads the previous area', async ({ page }) => {
  const problems = watchConsole(page);
  await openSandbox(page, '?fx=off');
  const cam = () => page.evaluate(() => window.__deadair?.camcorder() ?? null);
  const farm = gameData.sandbox.backgrounds[1];
  if (!farm?.tape) throw new Error('the second Sandbox background needs a tape image');
  const stem = (f: string): string => f.replace(/\.png$/, '');
  const opts = { view: 'live' as const, mono: gameData.camcorder.liveMono === true, scanlinePeriod: gameData.camcorder.scanlines.period, scrollX: 0, scrollY: 0 };
  // Right of the player (who stands at playerStartX): the porch and its pool.
  const region = [900, 90, 380, 490] as const;

  await page.keyboard.press('b');
  await expect.poll(async () => { const c = await cam(); return c && !c.loading ? c.background : null; }).toBe(farm.id);
  expect((await cam())?.pools).toBe(farm.lights.length);
  expect((await page.evaluate(() => window.__deadair?.player()))?.y).toBe(farm.groundY);
  const live = await canvasShot(page, `${screenshotsDir}sandbox-farm-live.png`);
  const liveDiff = differences(live, background(farm.live), region, farm.lights, opts);
  expect(liveDiff.count, liveDiff.first.join(' ')).toBe(0);

  await page.keyboard.press('t');
  await expect.poll(async () => (await cam())?.view).toBe('tape');
  const tape = await canvasShot(page, `${screenshotsDir}sandbox-farm-tape.png`);
  const tapeDiff = differences(tape, background(farm.tape), region, farm.lights, { ...opts, view: 'tape' });
  expect(tapeDiff.count, tapeDiff.first.join(' ')).toBe(0);
  await page.keyboard.press('t');
  await expect.poll(async () => (await cam())?.view).toBe('live');

  await page.keyboard.press('b');
  await expect.poll(async () => { const c = await cam(); return c && !c.loading ? c.background : null; }).toBe(gameData.sandbox.backgrounds[0]?.id);
  for (const f of [farm.live, farm.tape]) expect(await page.evaluate((k) => window.__deadair?.textureExists(k), stem(f)), f).toBe(false);
  expect(await page.evaluate((k) => window.__deadair?.textureExists(k), stem(gameData.sandbox.backgrounds[0]?.live ?? ''))).toBe(true);
  expect(problems).toEqual([]);
});

test('the Sandbox runs the kit run: holding R records one clip with its costs, 1 raises Static through a threshold', async ({ page }) => {
  const problems = watchConsole(page);
  await openSandbox(page);
  const run = () => page.evaluate(() => window.__deadair?.run() ?? null);
  const start = await run();
  expect(start?.phase).toBe('area');
  expect(start?.clips).toBe(0);
  const drain = gameData.meters.battery.drainPerSecond.recording;

  await page.keyboard.down('r');
  await page.waitForTimeout(150);
  expect((await page.evaluate(() => window.__deadair?.camcorder()))?.recording).toBe(true);
  await page.waitForTimeout(2350);
  const held = await run();
  expect(held?.deckRecording).toBe(true);
  await page.keyboard.up('r');
  await expect.poll(async () => (await run())?.clips, { timeout: 3000 }).toBe(1);
  const after = await run();
  expect(after?.deckRecording).toBe(false);
  const spent = (start?.battery ?? 0) - (after?.battery ?? 0);
  expect(spent).toBeGreaterThanOrEqual(2 * drain - 1e-6);
  expect(spent).toBeLessThanOrEqual(3 * drain + 1e-6);
  expect(after?.tape).toBeLessThan(start?.tape ?? 0);

  for (let i = 0; i < 3; i++) await page.keyboard.press('1');
  await expect.poll(async () => (await run())?.static).toBe(3 * gameData.sandbox.debug.staticStep);
  expect((await run())?.staticThresholds).toBe(1);
  expect((await page.evaluate(() => window.__deadair?.camcorder()))?.staticLevel).toBe(1);
  await page.keyboard.press('2');
  await expect.poll(async () => (await run())?.nerve).toBe((start?.nerve ?? 0) + gameData.sandbox.debug.nerveStep);
  expect(problems).toEqual([]);
});

test('the OSD: REC lights at once and a short tap records nothing; signal bars by place; tape OSD', async ({ page }) => {
  const problems = watchConsole(page);
  await openSandbox(page);
  const cam = () => page.evaluate(() => window.__deadair?.camcorder() ?? null);
  const run = () => page.evaluate(() => window.__deadair?.run() ?? null);
  const start = await cam();
  expect(start?.osd).toMatchObject({ view: 'live', rec: false, signalText: '3 BARS', noService: false, yearAt: -1 });
  expect(start?.osd.stampDate).toMatch(/^[A-Z]{3}\.[0-9]{2} [0-9]{4}$/);

  // A tap shorter than half a step: REC lights while R is down, goes off on release, and nothing is recorded.
  await page.keyboard.down('r');
  await expect.poll(async () => (await cam())?.osd.rec).toBe(true);
  await page.keyboard.up('r');
  await expect.poll(async () => (await cam())?.osd.rec).toBe(false);
  await page.waitForTimeout(1200);
  expect((await run())?.clips).toBe(0);

  await page.keyboard.press('t');
  await expect.poll(async () => (await cam())?.osd.view).toBe('tape');
  await canvasShot(page, `${screenshotsDir}sandbox-tape-osd.png`);
  await page.keyboard.press('t');

  // The farm is a dead zone except the porch signal spot (areas.json).
  await page.keyboard.press('b');
  await expect.poll(async () => { const c = await cam(); return c && !c.loading ? c.osd.signalText : null; }).toBe('NO SVC');
  expect((await cam())?.osd.noService).toBe(true);
  await page.keyboard.down('d');
  await expect.poll(async () => (await cam())?.osd.signalText, { timeout: 6000 }).toBe('1 BARS');
  await page.keyboard.up('d');
  await canvasShot(page, `${screenshotsDir}sandbox-farm-porch.png`);
  expect(problems).toEqual([]);
});

test('tape FX: steady static by level and the tracking band in tape view; a static burst at each threshold', async ({ page }) => {
  const problems = watchConsole(page);
  await openSandbox(page);
  const cam = () => page.evaluate(() => window.__deadair?.camcorder() ?? null);
  const levels = gameData.camcorder.tape.static.alphaByLevel;
  expect((await cam())?.fx).toEqual({ staticAlpha: 0, trackingVisible: false });

  await page.keyboard.press('t');
  await expect.poll(async () => (await cam())?.fx.trackingVisible).toBe(true);
  expect((await cam())?.fx.staticAlpha).toBeCloseTo(levels[0] ?? -1, 6);
  await page.keyboard.press('t');
  await expect.poll(async () => (await cam())?.view).toBe('live');

  // Three Static steps cross the first threshold: a burst in live view, then it ends.
  for (let i = 0; i < 3; i++) await page.keyboard.press('1');
  await expect.poll(async () => (await cam())?.burst, { timeout: 2000 }).toBe(true);
  await canvasShot(page, `${screenshotsDir}sandbox-burst.png`);
  await page.waitForTimeout(gameData.camcorder.tape.burst.seconds * 1000 + 300);
  expect((await cam())?.burst).toBe(false);
  expect((await cam())?.fx.staticAlpha).toBe(0);

  await page.keyboard.press('t');
  await expect.poll(async () => (await cam())?.fx.staticAlpha).toBeCloseTo(levels[1] ?? -1, 6);
  await canvasShot(page, `${screenshotsDir}sandbox-tape-static.png`);
  expect(problems).toEqual([]);
});
