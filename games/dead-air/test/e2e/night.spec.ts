// Smoke test of one whole night (spec slice-check Req 4.4): park at the farmhouse, REC a clip, the kitchen fuse and the
// drawers, the cellar panel and the breaker, a room switch, the Dark Gnome at the front door, the tunnel and the Hat Man
// at its black end, back to the van (the van visit if it follows), Enter ends the night, the tape index: no signal at
// the van, the drive to Hwy 9, a sale; dawn on the motel TV; Enter rewinds the tape. Keyboard and the read-only hook only.
// Positions and numbers come from the data files.
import { expect, test, type Page } from '@playwright/test';
import { area, areaData, gameData, hotspotX, openArea, screenshotsDir, waitForFight, watchConsole, type SaleView } from './helpers.ts';

const farm = areaData.areas.find((a) => a.id === gameData.explore.start.call);
const room = (id: string) => farm?.rooms?.find((r) => r.id === id);
const exitOf = (from: string, to: string | undefined, kind?: string) => room(from)?.exits.find((e) => (to === undefined ? e.kind === kind : e.to === to && e.kind !== undefined));
const labels = gameData.explore.labels;
const power = (farm as unknown as { power: { panel: string; fuse: { blown: number } } }).power;
const half = Math.ceil((gameData.player.figure[2] ?? 0) / 2);

const phase = async (page: Page): Promise<string> => (await page.evaluate(() => window.__deadair?.run()))?.phase ?? '';
const fightOf = (page: Page) => page.evaluate(() => window.__deadair?.fight() ?? null);
const sale = async (page: Page): Promise<SaleView> => {
  const s = await page.evaluate(() => window.__deadair?.sale() ?? null);
  if (!s) throw new Error('no sale reader');
  return s;
};

/** Fights met tonight, in order: the band each opened at (the view has no entity id) and how it ended. */
const fights: { opened: string; outcome: string | null }[] = [];

/** In a fight: BACK OFF until FAR, then FLEE (a collapse ends it too); Enter back to the Area scene. */
async function flee(page: Page): Promise<void> {
  await waitForFight(page);
  const opened = (await fightOf(page))?.band ?? '';
  for (let i = 0; i < 24; i++) {
    const f = await fightOf(page);
    if (!f || f.outcome !== null) break;
    const move = f.band === 'FAR' ? 'flee' : 'back';
    // The move key toggles: press it only when it isn't picked yet.
    if (f.move !== move) await page.keyboard.press(move === 'flee' ? '5' : '2');
    if (f.main !== 'none') await page.keyboard.press('w');
    await page.keyboard.press('Enter');
    await expect.poll(async () => ((await fightOf(page))?.turn ?? 0) > f.turn || (await fightOf(page))?.outcome !== null).toBe(true);
  }
  const outcome = (await fightOf(page))?.outcome ?? null;
  expect(['fled', 'lost']).toContain(outcome);
  fights.push({ opened, outcome });
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__deadair?.scene() === 'area');
}

/** Holds a direction (Shift to run) until the feet pass x; a fight on the way is fled, then the walk goes on. */
async function go(page: Page, x: number, run = true): Promise<void> {
  for (let tries = 0; tries < 6; tries++) {
    const start = (await area(page)).x;
    if (Math.abs(start - x) <= 4) return;
    const key = x < start ? 'a' : 'd';
    if (run) await page.keyboard.down('Shift');
    await page.keyboard.down(key);
    const got = await page.waitForFunction(
      ([to, left]) => {
        const h = window.__deadair;
        if (h?.scene() === 'fight') return 'fight';
        const a = h?.area();
        if (!a) return false;
        return (left ? a.x <= to + 4 : a.x >= to - 4) ? 'there' : false;
      },
      [x, key === 'a'] as const,
      { timeout: 20_000, polling: 20 },
    );
    const v = await got.jsonValue();
    await page.keyboard.up(key);
    if (run) await page.keyboard.up('Shift');
    if (v === 'there') return;
    await flee(page);
  }
  throw new Error(`could not walk to ${x}`);
}

/** Takes a stair or door: walk to its x, press its key. */
async function take(page: Page, from: string, to: string, key: string): Promise<void> {
  await go(page, exitOf(from, to)?.x ?? 0, false);
  await page.keyboard.press(key);
  await expect.poll(async () => (await area(page)).room).toBe(to);
}

/** After a collapse the run is in the van: Tab walks back to the porch. */
async function backInArea(page: Page): Promise<void> {
  if ((await phase(page)) !== 'van') return;
  await page.keyboard.press('Tab');
  await expect.poll(async () => phase(page)).toBe('area');
}

test('one night: park, house, power, loot, the Dark Gnome, the tunnel, the Hat Man, the van, the sale, dawn', async ({ page }) => {
  test.setTimeout(300_000);
  const problems = watchConsole(page);
  fights.length = 0;
  await openArea(page);
  expect((await area(page)).room).toBe('porch');

  // REC while walking in: an ordinary clip.
  await page.keyboard.down('r');
  await go(page, (room('living')?.rect?.[0] ?? 0) + 300, false);
  await page.waitForTimeout(800);
  await page.keyboard.up('r');
  await expect.poll(async () => (await page.evaluate(() => window.__deadair?.run()))?.clips ?? 0).toBeGreaterThanOrEqual(1);

  // The kitchen: the spare fuse, then the drawers (loot).
  await go(page, hotspotX('spare-fuse'));
  await expect.poll(async () => (await area(page)).hotspotPrompt).toBe(`E ${labels['take']}`);
  await page.keyboard.press('e');
  await expect.poll(async () => (await area(page)).inventory['fuse']).toBe(1);
  await go(page, hotspotX('kitchen-drawers'), false);
  await expect.poll(async () => (await area(page)).hotspotPrompt).toBe(`E ${labels['search']} 2 MIN NOISE +1`);
  await page.keyboard.press('e');
  await expect.poll(async () => (await area(page)).bag.container).toBe('kitchen-drawers');
  await page.keyboard.press('g');
  await expect.poll(async () => (await area(page)).bag.containers['kitchen-drawers']?.length ?? 0).toBe(0);
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await area(page)).bag.open).toBe(false);

  // Back into the living room from inside: the knock arms the front door.
  await go(page, (room('living')?.rect?.[0] ?? 0) + 40, false);
  await expect.poll(async () => (await area(page)).armed).toContain('front-door');

  // Power: the cellar panel (the blown slot), the breaker; up again, the living-room switch.
  await take(page, 'living', 'cellar', 's');
  await go(page, hotspotX(power.panel), false);
  const fuseKey = String((await area(page)).carried.findIndex((c) => c.item === 'fuse') + 1);
  await page.keyboard.press(fuseKey);
  await expect.poll(async () => (await area(page)).caption).toBe(labels['whichFuse']);
  await page.keyboard.press(String(power.fuse.blown));
  await expect.poll(async () => (await area(page)).power.fuseFixed).toBe(true);
  await expect.poll(async () => (await area(page)).hotspotPrompt).toBe(`E ${labels['breaker']}`);
  await page.keyboard.press('e');
  await expect.poll(async () => (await area(page)).power.breakerOn).toBe(true);
  await take(page, 'cellar', 'living', 'w');
  await go(page, hotspotX('switch-living'), false);
  await expect.poll(async () => (await area(page)).hotspotPrompt).toBe(`E ${labels['use']}`);
  await page.keyboard.press('e');
  await expect.poll(async () => (await area(page)).power.lit).toContain('living');

  // The Dark Gnome: OPEN the armed front door; F9 still switches the scale mode in the fight (once per press).
  const [dx = 0, , dw = 0] = farm?.interactables?.find((i) => i.id === 'front-door')?.rect ?? [];
  await go(page, dx + dw / 2 - 12, false);
  await expect.poll(async () => (await area(page)).hotspotPrompt).toBe(`E ${labels['door']}`);
  await page.keyboard.press('e');
  await waitForFight(page);
  const mode0 = (await page.evaluate(() => window.__deadair?.fit()))?.mode;
  await page.keyboard.press('F9');
  await expect.poll(async () => (await page.evaluate(() => window.__deadair?.fit()))?.mode).not.toBe(mode0);
  await page.keyboard.press('F9');
  await expect.poll(async () => (await page.evaluate(() => window.__deadair?.fit()))?.mode).toBe(mode0);
  await page.screenshot({ path: `${screenshotsDir}night-gnome.png` });
  await flee(page);
  await backInArea(page);

  // The tunnel and the Hat Man at its black end.
  // From wherever the fight left you on the ground floor (the living room or the porch): the cellar stairs.
  await take(page, 'living', 'cellar', 's');
  const hole = exitOf('cellar', 'tunnel');
  await go(page, hole?.x ?? 0, false);
  await expect.poll(async () => (await area(page)).exitPrompt).toBe(`E ${labels[hole?.label ?? ''] ?? ''}`);
  await page.keyboard.press('e');
  await expect.poll(async () => (await area(page)).room).toBe('tunnel');
  const tunnel = room('tunnel');
  await go(page, (tunnel?.walk?.[1] ?? 0) - 120);
  await page.keyboard.down('d');
  await waitForFight(page);
  await page.keyboard.up('d');
  await page.screenshot({ path: `${screenshotsDir}night-hat-man.png` });
  await flee(page);
  const collapsed = (await phase(page)) === 'van';

  // Back to the van: the tunnel, the cellar, the living room (it may knock), the porch (it may be at the door).
  if (!collapsed) {
    const back = exitOf('tunnel', 'cellar');
    await go(page, (tunnel?.walk?.[0] ?? 0) + half);
    await expect.poll(async () => (await area(page)).exitPrompt).toBe(`E ${labels[back?.label ?? ''] ?? ''}`);
    await page.keyboard.press('e');
    await expect.poll(async () => (await area(page)).room).toBe('cellar');
    await take(page, 'cellar', 'living', 'w');
    const van = exitOf('porch', undefined, 'van');
    await go(page, (van?.x ?? 0) - gameData.explore.reachPx + 8);
    if ((await phase(page)) === 'area') {
      await expect.poll(async () => (await area(page)).exitPrompt).toBe(`TAB ${labels['van']}`);
      await page.keyboard.press('Tab');
    }
  }
  await expect.poll(async () => phase(page)).toBe('van');
  // The van visit: a horror that was fled follows you to the van.
  const visit = await page
    .waitForFunction(() => window.__deadair?.scene() === 'fight', null, { timeout: 4_000 })
    .then(() => true)
    .catch(() => false);
  if (visit) await flee(page);
  await expect.poll(async () => (await area(page)).card).toBe(labels['inVan']);
  expect(fights.length).toBeGreaterThanOrEqual(2);
  expect(fights[0]?.opened).toBe('NEAR');
  expect(fights[1]?.opened).toBe('FAR');

  // Enter ends the night: the tape index over the sleeping Area. No signal at the van.
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__deadair?.scene() === 'sale' && window.__deadair.sale() !== null);
  let s = await sale(page);
  expect(s).toMatchObject({ phase: 'sell', location: 'van', bars: 0, canSell: false });
  expect(s.rows.length).toBeGreaterThanOrEqual(1);
  expect(s.rows.some((r) => r.category === 'ordinary')).toBe(true);
  // A call without signal is refused; the reason shows.
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await sale(page)).status).toContain('no signal');
  // H: Hwy 9, signal; the drive takes its minutes.
  const clock0 = s.clock;
  await page.keyboard.press('h');
  await expect.poll(async () => (await sale(page)).canSell).toBe(true);
  s = await sale(page);
  expect(s.location).toBe('highway');
  expect(s.clock).not.toBe(clock0);

  // The mouse: a click on the second buyer's cell of the first row picks both.
  const sv = (gameData as unknown as { saleView: { buyers: { x: number[] }; rows: { y: number } } }).saleView;
  const fit = await page.evaluate(() => window.__deadair?.fit());
  const k = (fit?.cssWidth ?? 1280) / 1280;
  await page.mouse.click((fit?.cssLeft ?? 0) + ((sv.buyers.x[1] ?? 0) + 20) * k, (fit?.cssTop ?? 0) + (sv.rows.y + 4) * k);
  await expect.poll(async () => [(await sale(page)).row, (await sale(page)).buyer]).toEqual([0, 1]);
  await page.keyboard.press('1');

  // Pick a clip and a buyer that takes it (an entity clip to the tabloid if there is one), then call.
  const pick = (() => {
    for (const [buyer, wanted] of [
      ['national-eye', 'entity-kept'],
      ['klsm', ''],
    ] as const) {
      const row = s.rows.findIndex((r) => (wanted === '' || r.category === wanted) && r.offers.find((o) => o.buyer === buyer)?.ok);
      if (row >= 0) return { row, buyer: s.rows[row]?.offers.findIndex((o) => o.buyer === buyer) ?? 0 };
    }
    throw new Error('no buyer takes any clip');
  })();
  for (let i = 0; i < pick.row; i++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press(String(pick.buyer + 1));
  await expect.poll(async () => [(await sale(page)).row, (await sale(page)).buyer]).toEqual([pick.row, pick.buyer]);
  await page.screenshot({ path: `${screenshotsDir}night-sale.png` });
  const offer = s.rows[pick.row]?.offers[pick.buyer];
  const cash0 = s.cash;
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await sale(page)).cash).toBe(cash0 + (offer?.cents ?? 0));
  s = await sale(page);
  expect(s.status).toContain('SOLD');

  // D: dawn. The report on the motel TV; the sale shows as the lower-third (local) or the fax (tabloid).
  await page.keyboard.press('d');
  // The drive home first (spec night-loop), then the dawn card.
  await page.waitForFunction(() => window.__deadair?.drive()?.mode === 'home', null, { timeout: 10_000 });
  await page.waitForFunction(() => window.__deadair?.scene() === 'sale' && window.__deadair.sale()?.phase === 'dawn', null, { timeout: 20_000 });
  s = await sale(page);
  expect(s.report?.night).toBe(1);
  expect(s.report?.sold.map((x) => x.buyer)).toEqual([offer?.buyer]);
  expect(s.report?.last).toBe(false);
  const shows = (gameData as unknown as { saleView: { dawnShows: Record<string, string> } }).saleView.dawnShows[offer?.buyer ?? ''];
  expect(s.lowerThird).toBe(shows === 'lowerThird');
  expect(s.fax).toBe(shows === 'fax');
  await page.screenshot({ path: `${screenshotsDir}night-dawn.png` });

  // Enter: night 2 starts at Dusk with the same run (spec night-loop); the sale screen and its picture are gone.
  const cashAtDawn = s.cash;
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__deadair?.scene() === 'dusk' && window.__deadair.dusk()?.night === 2, null, { timeout: 30_000 });
  expect(await page.evaluate(() => window.__deadair?.sale() ?? null)).toBeNull();
  expect((await page.evaluate(() => window.__deadair?.dusk()))?.cash).toBe(cashAtDawn);
  expect(problems).toEqual([]);
});
