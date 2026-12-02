// Smoke test of the grid inventory and looting (spec inventory-loot): searching a container says its cost first, takes
// game minutes and opens the camera bag with it on the right; G takes everything; the bag screen moves units with E,
// turns them with R, and takes clicks and drags; a cassette moved into the camera is loaded; the van stash keeps
// what is left in it; I closes.
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { area, areaData, fleeFight, gameData, hotspotX, openArea, screenshotsDir, walkTo, watchConsole } from './helpers.ts';

const labels = gameData.explore.labels;
const bagView = (gameData as unknown as { bagView: { cell: number; at: Record<string, [number, number]> } }).bagView;
const farm = areaData.areas.find((a) => a.id === gameData.explore.start.call);
const exitOf = (from: string, kind: string) => farm?.rooms?.find((r) => r.id === from)?.exits.find((e) => e.kind === kind);

/** The page point at the centre of a bag cell (the game's 1280x720 frame scaled into the page). */
async function cellPoint(page: Page, box: string, x: number, y: number): Promise<[number, number]> {
  const fit = await page.evaluate(() => window.__deadair?.fit());
  const k = (fit?.cssWidth ?? 1280) / 1280;
  const [bx, by] = bagView.at[box] ?? [0, 0];
  return [(fit?.cssLeft ?? 0) + (bx + (x + 0.5) * bagView.cell) * k, (fit?.cssTop ?? 0) + (by + (y + 0.5) * bagView.cell) * k];
}

/** Searches the kitchen drawers and takes all (the knife is fixed there). */
async function knifeInBag(page: Page): Promise<void> {
  await walkTo(page, hotspotX('kitchen-drawers'));
  await page.keyboard.press('e');
  await expect.poll(async () => (await area(page)).bag.container).toBe('kitchen-drawers');
  await page.keyboard.press('g');
  await expect.poll(async () => (await area(page)).inventory['knife']).toBe(1);
}

test('search the kitchen drawers: minutes pass, the knife is in the drawer, G takes it into the bag', async ({ page }) => {
  const problems = watchConsole(page);
  await openArea(page);
  await walkTo(page, hotspotX('kitchen-drawers'));
  // The cost before the search (task 11): the drawers' minutes and Noise from areas.json.
  await expect.poll(async () => (await area(page)).hotspotPrompt).toBe(`E ${labels['search']} 2 MIN NOISE +1`);
  const before = (await page.evaluate(() => window.__deadair?.run()))?.clockSec ?? 0;
  await page.keyboard.press('e');
  await expect.poll(async () => (await area(page)).bag.container).toBe('kitchen-drawers');
  let a = await area(page);
  expect(a.bag.open).toBe(true);
  expect(a.bag.containers['kitchen-drawers']?.map((p) => p.item)).toContain('knife');
  expect((await page.evaluate(() => window.__deadair?.run()))?.clockSec ?? 0).toBeGreaterThanOrEqual(before + 120);
  await page.screenshot({ path: `${screenshotsDir}loot-drawers.png` });
  // While the bag is open the player doesn't walk.
  const x = a.x;
  await page.keyboard.press('g');
  await expect.poll(async () => (await area(page)).inventory['knife']).toBe(1);
  a = await area(page);
  expect(a.x).toBe(x);
  expect(a.bag.containers['kitchen-drawers']?.some((p) => p.item === 'knife')).toBe(false);
  expect(a.bag.items.find((p) => p.item === 'knife')?.c).toBeDefined();
  expect(a.bag.kg).toBeGreaterThan(0);
  await page.screenshot({ path: `${screenshotsDir}loot-taken.png` });
  await page.keyboard.press('i');
  await expect.poll(async () => (await area(page)).bag.open).toBe(false);
  // Searched once: the prompt only opens it, and E opens it again with no time spent.
  await expect.poll(async () => (await area(page)).hotspotPrompt).toBe(`E ${labels['look']}`);
  const t1 = (await page.evaluate(() => window.__deadair?.run()))?.clockSec ?? 0;
  await page.keyboard.press('e');
  await expect.poll(async () => (await area(page)).bag.container).toBe('kitchen-drawers');
  expect((await page.evaluate(() => window.__deadair?.run()))?.clockSec ?? 0).toBeLessThan(t1 + 60);
  await page.keyboard.press('Escape');
  expect(problems).toEqual([]);
});

test('the bag: I opens it, the knife can be lifted into a hand and back, I closes', async ({ page }) => {
  const problems = watchConsole(page);
  await openArea(page);
  await walkTo(page, hotspotX('kitchen-drawers'));
  await page.keyboard.press('e');
  await expect.poll(async () => (await area(page)).bag.container).toBe('kitchen-drawers');
  await page.keyboard.press('g');
  await expect.poll(async () => (await area(page)).inventory['knife']).toBe(1);
  await page.keyboard.press('i');
  await page.keyboard.press('i');
  await expect.poll(async () => (await area(page)).bag.open).toBe(true);
  expect((await area(page)).bag.container).toBeNull();
  // Find the knife and lift it with E, then Tab to the left hand and drop it there.
  const knife = (await area(page)).bag.items.find((p) => p.item === 'knife');
  expect(knife).toBeDefined();
  for (let i = 0; i < 8 && (await area(page)).bag.focus.box !== knife?.c; i++) await page.keyboard.press('Tab');
  for (let i = 0; i < (knife?.x ?? 0); i++) await page.keyboard.press('ArrowRight');
  for (let i = 0; i < (knife?.y ?? 0); i++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('e');
  await expect.poll(async () => (await area(page)).bag.held).toBe('knife');
  for (let i = 0; i < 8 && (await area(page)).bag.focus.box !== 'left-hand'; i++) await page.keyboard.press('Tab');
  await page.keyboard.press('e');
  await expect.poll(async () => (await area(page)).bag.items.find((p) => p.item === 'knife')?.c).toBe('left-hand');
  expect((await area(page)).bag.held).toBeNull();
  await page.screenshot({ path: `${screenshotsDir}bag.png` });
  await page.keyboard.press('i');
  await expect.poll(async () => (await area(page)).bag.open).toBe(false);
  expect(problems).toEqual([]);
});

test('the bag by hand: R turns the lifted knife; a click lifts and a click drops; a drag moves it (task 18)', async ({ page }) => {
  const problems = watchConsole(page);
  await openArea(page);
  await knifeInBag(page);
  const knifeAt = async () => (await area(page)).bag.items.find((p) => p.item === 'knife');
  // Click on the knife's cell: lifted; R turns it; a click on the backpack's top-left cell drops it turned.
  const k = await knifeAt();
  await page.mouse.click(...(await cellPoint(page, k?.c ?? '', k?.x ?? 0, k?.y ?? 0)));
  await expect.poll(async () => (await area(page)).bag.held).toBe('knife');
  await page.keyboard.press('r');
  await page.mouse.click(...(await cellPoint(page, 'backpack', 0, 0)));
  await expect.poll(async () => (await knifeAt())?.c).toBe('backpack');
  expect(await knifeAt()).toMatchObject({ x: 0, y: 0, rot: !k?.rot });
  // A drag: down on it, move, up on another cell.
  const [fx, fy] = await cellPoint(page, 'backpack', 0, 0);
  const [tx, ty] = await cellPoint(page, 'backpack', 2, 2);
  await page.mouse.move(fx, fy);
  await page.mouse.down();
  await page.mouse.move(tx, ty, { steps: 4 });
  await page.mouse.up();
  await expect.poll(async () => (await knifeAt())?.x).toBe(2);
  expect((await knifeAt())?.y).toBe(2);
  expect((await area(page)).bag.held).toBeNull();
  await page.keyboard.press('Escape');
  expect(problems).toEqual([]);
});

test('the camera slot: the cassette from the TV cabinet goes into the camera and is loaded (task 14)', async ({ page }) => {
  const problems = watchConsole(page);
  await openArea(page);
  await walkTo(page, hotspotX('tv'));
  await page.keyboard.press('e');
  await expect.poll(async () => (await area(page)).bag.container).toBe('tv');
  const tape = (await area(page)).bag.containers['tv']?.find((p) => p.item === 'cassette');
  expect(tape).toBeDefined();
  const log = async () => (await area(page)).log;
  await page.mouse.click(...(await cellPoint(page, 'open', tape?.x ?? 0, tape?.y ?? 0)));
  await expect.poll(async () => (await area(page)).bag.held).toBe('cassette');
  await page.mouse.click(...(await cellPoint(page, 'camera', 0, 0)));
  await expect.poll(async () => (await log()).some((e) => e.numbers['loaded'] === true)).toBe(true);
  expect((await area(page)).bag.containers['tv']?.some((p) => p.item === 'cassette')).toBe(false);
  await page.screenshot({ path: `${screenshotsDir}bag-camera.png` });
  await page.keyboard.press('Escape');
  expect(problems).toEqual([]);
});

test('the van stash keeps what is put in it: the knife to the stash, back to the house, back to the van (task 21)', async ({ page }) => {
  const problems = watchConsole(page);
  await openArea(page);
  await knifeInBag(page);
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await area(page)).bag.open).toBe(false);
  // A fight on the way (the gnome knocks at the front door, and may come to the van): flee it and carry on.
  const scene = async (): Promise<string | null> => page.evaluate(() => window.__deadair?.scene() ?? null);
  const settle = async (): Promise<void> => {
    await page.keyboard.up('d');
    await page.keyboard.up('Shift');
    if ((await scene()) === 'fight') await fleeFight(page);
  };
  // The ground floor is one walk (kitchen, living room, porch): right to the van exit at the porch's yard edge.
  const toVan = async (): Promise<void> => {
    const van = exitOf('porch', 'van');
    for (let i = 0; i < 3 && (await area(page)).exitPrompt !== `TAB ${labels['van']}`; i++) {
      await walkTo(page, (van?.x ?? 0) - gameData.explore.reachPx + 8).catch(settle);
      await settle();
    }
    await expect.poll(async () => (await area(page)).exitPrompt).toBe(`TAB ${labels['van']}`);
    await page.keyboard.press('Tab');
    await expect.poll(async () => (await page.evaluate(() => window.__deadair?.run()))?.phase).toBe('van');
    await page.waitForTimeout(500);
    await settle();
  };
  await toVan();
  // In the van the bag opens on the stash: the knife goes in.
  await page.keyboard.press('i');
  await expect.poll(async () => (await area(page)).bag.container).toBe('van');
  const k = (await area(page)).bag.items.find((p) => p.item === 'knife');
  await page.mouse.click(...(await cellPoint(page, k?.c ?? '', k?.x ?? 0, k?.y ?? 0)));
  await page.mouse.click(...(await cellPoint(page, 'open', 0, 0)));
  await expect.poll(async () => (await area(page)).bag.stash.map((p) => p.item)).toEqual(['knife']);
  expect((await area(page)).inventory['knife'] ?? 0).toBe(0);
  await page.screenshot({ path: `${screenshotsDir}bag-stash.png` });
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await area(page)).bag.open).toBe(false);
  // Out and back in: the stash still has it.
  await page.waitForTimeout(300);
  await page.keyboard.press('Tab');
  await expect.poll(async () => (await page.evaluate(() => window.__deadair?.run()))?.phase).toBe('area');
  await toVan();
  await page.keyboard.press('i');
  await expect.poll(async () => (await area(page)).bag.stash.map((p) => p.item)).toEqual(['knife']);
  await page.keyboard.press('Escape');
  expect(problems).toEqual([]);
});
