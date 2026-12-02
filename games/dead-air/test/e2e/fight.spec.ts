// Smoke test of the Fight scene (spec combat, docs/COMBAT_AND_LOOT_DESIGN.md B): the Dark Gnome knocks, the door opens into a
// fight through the viewfinder; TALK answers its question, ADVANCE + ATTACK aims at a part, BACK OFF to FAR and FLEE
// end it; Enter wakes the Area. Then the Hat Man at the end of the tunnel. Numbers come from the data files.
import { expect, test, type Page } from '@playwright/test';
import { area, areaData, gameData, openArea, screenshotsDir, walkTo, watchConsole } from './helpers.ts';

const farm = areaData.areas.find((a) => a.id === gameData.explore.start.call);
const door = farm?.interactables?.find((i) => i.id === 'front-door');
const living = farm?.rooms?.find((r) => r.id === 'living');
const room = (id: string) => farm?.rooms?.find((r) => r.id === id);
const fightOf = (page: Page) => page.evaluate(() => window.__deadair?.fight());

async function waitForFight(page: Page): Promise<void> {
  await page.waitForFunction(() => window.__deadair?.scene() === 'fight' && window.__deadair.fight()?.ready === true, null, { timeout: 15_000 });
}

/** Plays a turn: the keys, then Enter; waits for the turn to count up (or the end). */
async function turn(page: Page, ...keys: string[]): Promise<void> {
  const before = (await fightOf(page))?.turn ?? 0;
  for (const k of keys) await page.keyboard.press(k);
  await page.keyboard.press('Enter');
  await expect.poll(async () => ((await fightOf(page))?.turn ?? 0) > before || (await fightOf(page))?.outcome !== null).toBe(true);
}

test('the front door: the Dark Gnome knocks, the fight opens at NEAR; talk, close in and hit, back off and flee; back in the area', async ({ page }) => {
  const problems = watchConsole(page);
  await openArea(page);
  // Into the kitchen and back: the knock arms the door.
  await walkTo(page, (living?.rect?.[0] ?? 0) - 30);
  await expect.poll(async () => (await area(page)).room).toBe('kitchen');
  await walkTo(page, (living?.rect?.[0] ?? 0) + 20, false);
  await expect.poll(async () => (await area(page)).armed).toEqual([door?.id]);
  const [x = 0, , w = 0] = (door as { rect?: number[] } | undefined)?.rect ?? [];
  await walkTo(page, x + w / 2 - 12, false);
  await expect.poll(async () => (await area(page)).hotspotPrompt).toBe(`E ${gameData.explore.labels['door']}`);
  await page.keyboard.press('e');
  await waitForFight(page);
  let f = await fightOf(page);
  expect(f).toMatchObject({ open: true, band: 'NEAR', stance: 'rec', shown: 'ASK', turn: 1, outcome: null });
  await page.screenshot({ path: `${screenshotsDir}fight-door.png` });

  // TALK answers "CAN I COME IN?".
  const nerve = (await page.evaluate(() => window.__deadair?.run()))?.nerve ?? 0;
  await turn(page, 't');
  expect((await page.evaluate(() => window.__deadair?.run()))?.nerve).toBe(nerve);
  // Aim at the head (arrows), ADVANCE and ATTACK with the fists: the line says hit or miss.
  await page.keyboard.press('ArrowUp');
  await expect.poll(async () => (await fightOf(page))?.target).toBe('head');
  await turn(page, '1', 'a');
  f = await fightOf(page);
  expect(f?.band).not.toBe('NEAR');
  expect(f?.lines.some((l) => /^fists at the head: (hit|miss)$/.test(l))).toBe(true);
  await page.screenshot({ path: `${screenshotsDir}fight-hit.png` });
  // Back off to FAR (a grapple may hold on: try a few times), then flee.
  for (let i = 0; i < 8 && (await fightOf(page))?.band !== 'FAR' && (await fightOf(page))?.outcome === null; i++) await turn(page, '2', 'w');
  if ((await fightOf(page))?.outcome === null) await turn(page, '5', 'w');
  f = await fightOf(page);
  expect(['fled', 'lost']).toContain(f?.outcome);
  await page.screenshot({ path: `${screenshotsDir}fight-end.png` });
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__deadair?.scene() === 'area');
  const a = await area(page);
  expect(a.log.some((e) => e.numbers['fightEnded'] === true)).toBe(true);
  expect(problems).toEqual([]);
});

test('the tunnel: the Hat Man waits at the black end; the fight opens at FAR', async ({ page }) => {
  const problems = watchConsole(page);
  await openArea(page);
  const down = room('living')?.exits.find((e) => e.to === 'cellar');
  await walkTo(page, down?.x ?? 0);
  await page.keyboard.press('s');
  await expect.poll(async () => (await area(page)).room).toBe('cellar');
  const hole = room('cellar')?.exits.find((e) => e.to === 'tunnel');
  await walkTo(page, hole?.x ?? 0, false);
  await page.keyboard.press('e');
  await expect.poll(async () => (await area(page)).room).toBe('tunnel');
  const tunnel = room('tunnel') as { walk?: number[] } | undefined;
  await walkTo(page, (tunnel?.walk?.[1] ?? 0) - 120);
  // Keep walking into the black end: the fight opens before the end of the walk.
  await page.keyboard.down('d');
  await waitForFight(page);
  await page.keyboard.up('d');
  const f = await fightOf(page);
  expect(f).toMatchObject({ band: 'FAR', shown: 'STARE', stance: 'rec' });
  await page.screenshot({ path: `${screenshotsDir}fight-tunnel.png` });
  // The camera down: he can't be hurt, and he comes closer when you don't film.
  await turn(page, '4', 'w');
  await turn(page, 'w');
  expect((await fightOf(page))?.lines.some((l) => l.startsWith('APPROACH'))).toBe(true);
  expect(problems).toEqual([]);
});
