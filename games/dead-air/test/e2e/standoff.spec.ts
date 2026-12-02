// SUPERSEDED (spec combat, 10 Nov 2026): the Kid is now fought (test/e2e/fight.spec.ts); these standoff tests are
// skipped until a farmhouse horror uses the standoff again. Kept for the hitchhiker's standoff (row 11).
// Smoke test of the Standoff scene (spec standoff, Req 8): the Black-Eyed Kids at the farmhouse front door, played to
// "gone" with the keys, then back in the Area where the player stood. Numbers come from the data files.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';
import { area, areaData, gameData, openArea, screenshotsDir, standoff, waitForStandoff, walkTo, watchConsole } from './helpers.ts';

const read = (file: string): unknown => JSON.parse(readFileSync(fileURLToPath(new URL(`../../data/${file}`, import.meta.url)), 'utf8'));
const rules = read('standoff.json') as { roundMinutes: number; actions: { id: string; key: string }[] };
const kids = (read('entities.json') as { entities: { id: string; standoff?: { hold: number; reach: string[]; startReach: number; intents: string[]; short: string; lines?: Record<string, string> } }[] }).entities.find((e) => e.id === 'dark-gnome');
const farm = (
  read('areas.json') as {
    areas: { id: string; rooms?: { id: string; rect?: number[] | null }[]; interactables?: { id: string; rect?: number[]; standoff?: string; knock?: { sfx: string; caption: string } }[] }[];
  }
).areas.find((a) => a.id === gameData.explore.start.call);
const door = farm?.interactables?.find((i) => i.standoff === 'dark-gnome');
const living = farm?.rooms?.find((r) => r.id === 'living');
const kidsEntity = (read('entities.json') as { entities: { id: string; standoffScene?: { sfx: string; sheet: string }; standoffScenes?: Record<string, { sfx: string; sheet: string }> }[] }).entities.find(
  (e) => e.id === 'dark-gnome',
);
const kidsScene = kidsEntity?.standoffScene;
// The van window has its own picture and sound (spec farmhouse-v2 Req 10).
const vanScene = kidsEntity?.standoffScenes?.['van'];
const key = (action: string): string => rules.actions.find((a) => a.id === action)?.key ?? '?';
const layout = (read('game.json') as { standoff: { cards: { first: number[]; size: number[]; step: number } } }).standoff as { cards: { first: [number, number]; size: [number, number]; step: number } };
const run = (page: Page) => page.evaluate(() => window.__deadair?.run());

async function play(page: Page, action: string): Promise<void> {
  const before = (await standoff(page)).lines.length;
  await page.keyboard.press(key(action));
  await expect.poll(async () => (await standoff(page)).lines.length > before || (await standoff(page)).ended).toBe(true);
}

/** Clicks a card in the row (positions from game.json standoff.cards, through the canvas fit). */
async function clickCard(page: Page, action: string): Promise<void> {
  const i = (await standoff(page)).cards.findIndex((c) => c.action === action);
  const fit = await page.evaluate(() => window.__deadair?.fit());
  const c = layout.cards;
  const x = c.first[0] + i * c.step + c.size[0] / 2;
  const y = c.first[1] + c.size[1] / 2;
  const scale = (fit?.cssWidth ?? 1280) / 1280;
  await page.mouse.click((fit?.cssLeft ?? 0) + x * scale, (fit?.cssTop ?? 0) + y * scale);
}

/** From the porch into the living room, to the front door. */
async function toDoor(page: Page): Promise<void> {
  const [x = 0, , w = 0] = door?.rect ?? [];
  await walkTo(page, x + w / 2 - 12, false);
  await expect.poll(async () => (await area(page)).room).toBe('living');
}

/** Into the kitchen and back to the door: the knock. */
async function knock(page: Page): Promise<void> {
  const knocks = (await standoffSfx(page))[door?.knock?.sfx ?? ''] ?? 0;
  await walkTo(page, (living?.rect?.[0] ?? 0) - 30);
  await expect.poll(async () => (await area(page)).room).toBe('kitchen');
  // Step back into the living room: the knock comes at once (the caption lasts explore.caption.seconds).
  await walkTo(page, (living?.rect?.[0] ?? 0) + 20, false);
  await expect.poll(async () => (await area(page)).armed).toEqual([door?.id]);
  expect((await standoffSfx(page))[door?.knock?.sfx ?? '']).toBe(knocks + 1);
  expect((await area(page)).caption).toBe(door?.knock?.caption.toUpperCase());
  await page.screenshot({ path: `${screenshotsDir}area-knock.png` });
  await toDoor(page);
  await expect.poll(async () => (await area(page)).hotspotPrompt).toBe(`E ${gameData.explore.labels['door']}`);
}

/** Sound plays so far (the hook keeps them in the standoff reader and here through the Area's log-free counter). */
async function standoffSfx(page: Page): Promise<Record<string, number>> {
  return page.evaluate(() => window.__deadair?.sfx() ?? {});
}

test.skip('the front door: the Kids, played to gone with the keys; back in the area where you stood', async ({ page }) => {
  const problems = watchConsole(page);
  await openArea(page);
  expect(areaData.areas.length).toBeGreaterThan(0);
  // The slice bought its standoff items (explore.start.buy).
  expect((await area(page)).inventory).toMatchObject({ salt: 1, flare: 1 });
  await toDoor(page);
  // Before the knock the door is only a door (Req 6.2).
  await expect.poll(async () => (await area(page)).hotspotPrompt).toBe(`E ${gameData.explore.labels['use']}`);
  await page.keyboard.press('e');
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => window.__deadair?.scene())).toBe('area');
  // Into the kitchen and back: they knock (the sound, the caption) and the door reads OPEN (Req 6.1).
  await knock(page);
  const pose = await area(page);
  const r0 = await run(page);
  await page.keyboard.press('e');
  let s = await waitForStandoff(page);
  expect(s.sfx[kidsScene?.sfx ?? '']).toBeGreaterThanOrEqual(1);
  expect(s).toMatchObject({ entity: 'dark-gnome', where: door?.id, source: 'area', from: 'area', round: 1, hold: kids?.standoff?.hold, intent: kids?.standoff?.intents[0], next: kids?.standoff?.intents[1], frame: 0, wantKnown: false });
  expect(s.reachLabel).toBe(kids?.standoff?.reach[kids.standoff.startReach]);
  expect(s.cards.map((c) => c.action)).toEqual(['film', 'light', 'talk', 'lie', 'item', 'wait', 'back-off']);
  expect(s.cards.find((c) => c.action === 'light')?.state).toBe('NO EFFECT');
  await page.screenshot({ path: `${screenshotsDir}standoff-round1.png` });

  // Round 1 (ASK): TALK learns the want and answers; LIE takes 2 Hold. The round resolves after the second card.
  await play(page, 'talk');
  await play(page, 'lie');
  s = await standoff(page);
  expect(s).toMatchObject({ round: 2, hold: (kids?.standoff?.hold ?? 0) - 2, frame: 1, wantKnown: true, played: [] });
  // An answered ASK changes nothing: the line is the Kid's own (entities.json short and lines).
  const ask = kids?.standoff?.lines?.['ASK'];
  expect(s.lines).toEqual(['R1 YOU: TALK - LEARN THE WANT', 'R1 YOU: LIE - HOLD -2', `R1 ${kids?.standoff?.short}: ASK - ${ask}`]);
  await page.screenshot({ path: `${screenshotsDir}standoff-round2.png` });

  // Round 2 (APPROACH): TALK is the right answer ("no phone"); FILM by clicking its card (Req 8.7): Hold 0, gone.
  await play(page, 'talk');
  await clickCard(page, 'film');
  await expect.poll(async () => (await standoff(page)).ended).toBe(true);
  s = await standoff(page);
  expect(s).toMatchObject({ ended: true, open: false, outcome: 'gone' });
  const r1 = await run(page);
  expect(r1?.clips).toBe((r0?.clips ?? 0) + 1);
  expect(r1?.tape).toBe((r0?.tape ?? 0) - 1);
  expect(r1?.nerve).toBe((r0?.nerve ?? 0) - 2);
  expect(r1?.clockSec).toBe((r0?.clockSec ?? 0) + 2 * rules.roundMinutes * 60);
  await page.screenshot({ path: `${screenshotsDir}standoff-end.png` });

  // Enter: back in the Area, where you stood, the standoff over for tonight.
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__deadair?.scene() === 'area');
  const back = await area(page);
  expect(back).toMatchObject({ room: pose.room, x: pose.x, facing: pose.facing, screen: pose.screen });
  expect(back.events['standoffOpened']).toBe(1);
  expect(back.events['standoffEnded']).toBe(1);
  expect(await page.evaluate(() => window.__deadair?.standoff())).toBeNull();
  // Gone for tonight: the door is only a door again, and nothing knocks.
  expect(back.armed).toEqual([]);
  await expect.poll(async () => (await area(page)).hotspotPrompt).toBe(`E ${gameData.explore.labels['use']}`);
  await page.keyboard.press('e');
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => window.__deadair?.scene())).toBe('area');
  // The Area plays on: walking works after the wake.
  await walkTo(page, pose.x - 100, false);
  expect(problems).toEqual([]);
});

test.skip('the van: back off at the door; parked near, they come to the van one step closer and get in', async ({ page }) => {
  const problems = watchConsole(page);
  await openArea(page);
  await toDoor(page);
  await knock(page);
  await page.keyboard.press('e');
  await waitForStandoff(page);
  const rattles = (await standoff(page)).sfx[kidsScene?.sfx ?? ''] ?? 0;
  await play(page, 'back-off');
  expect(await standoff(page)).toMatchObject({ ended: true, outcome: 'following' });
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__deadair?.scene() === 'area');
  expect((await area(page)).flags.following).toEqual(['dark-gnome']);

  // Tab at the porch's yard edge: the van; the Kids are due there (parking near) and open at once.
  const van = areaData.areas.find((a) => a.id === gameData.explore.start.call)?.rooms?.find((r) => r.id === 'porch')?.exits.find((e) => e.kind === 'van');
  await walkTo(page, (van?.x ?? 0) - gameData.explore.reachPx + 8);
  const knocks = (await standoffSfx(page))[vanScene?.sfx ?? ''] ?? 0;
  await page.keyboard.press('Tab');
  let s = await waitForStandoff(page);
  const startSteps = (kids?.standoff?.reach.length ?? 0) - 1 - (kids?.standoff?.startReach ?? 0);
  expect(s).toMatchObject({ where: 'van', source: 'van', from: 'area', round: 1, reach: startSteps - 1, frame: 3, sheet: vanScene?.sheet });
  await page.screenshot({ path: `${screenshotsDir}standoff-van.png` });
  expect((await run(page))?.phase).toBe('van');

  // Two rounds with no cards: their ASK costs Nerve, their APPROACH gets them in. One rattle per round.
  const nerve0 = (await run(page))?.nerve ?? 0;
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await standoff(page)).round).toBe(2);
  expect((await run(page))?.nerve).toBe(nerve0 - 1);
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await standoff(page)).ended).toBe(true);
  s = await standoff(page);
  expect(s.outcome).toBe('inside');
  expect(s.sfx[kidsScene?.sfx ?? '']).toBe(rattles);
  expect(s.sfx[vanScene?.sfx ?? '']).toBe(knocks + 2);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__deadair?.scene() === 'area');
  const a = await area(page);
  expect(a).toMatchObject({ card: gameData.explore.labels['inVan'], flags: { inside: ['dark-gnome'], following: [] } });
  // Inside for the night: no more knocks, no more visits.
  await page.keyboard.press('Tab');
  await expect.poll(async () => (await run(page))?.phase).toBe('area');
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__deadair?.scene())).toBe('area');
  expect(problems).toEqual([]);
});
