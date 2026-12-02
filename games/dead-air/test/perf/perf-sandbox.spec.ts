// Frame time in the Sandbox (camcorder-view Req 9.5): 60 s of walking, recording and both views, with Chrome's CPU
// throttled 4× through CDP, as performance.md asks of test:perf. Prints the numbers; asserts only that it ran.
import { writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { openSandbox, screenshotsDir } from '../e2e/helpers.ts';

declare global {
  interface Window {
    __frames?: number[];
  }
}

const SECONDS = 60;

test('Sandbox frame time, 60 s, CPU throttled 4x', async ({ page }) => {
  await openSandbox(page);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.evaluate(() => {
    const frames: number[] = [];
    window.__frames = frames;
    let last = performance.now();
    const tick = (now: number): void => {
      frames.push(now - last);
      last = now;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  // A scripted minute: walk both ways, record while walking, switch views, cross a Static threshold, change background.
  const start = Date.now();
  let step = 0;
  while (Date.now() - start < SECONDS * 1000) {
    const key = step % 2 === 0 ? 'd' : 'a';
    await page.keyboard.down(key);
    if (step % 3 === 0) await page.keyboard.down('r');
    await page.waitForTimeout(2500);
    await page.keyboard.up('r');
    await page.keyboard.up(key);
    if (step % 4 === 1) await page.keyboard.press('t');
    if (step === 5) for (let i = 0; i < 3; i++) await page.keyboard.press('1');
    if (step === 9) await page.keyboard.press('b');
    step++;
  }

  const frames = (await page.evaluate(() => window.__frames?.slice(5) ?? [])).sort((a, b) => a - b);
  const pick = (q: number): number => frames[Math.min(frames.length - 1, Math.floor(q * frames.length))] ?? Number.NaN;
  const textures = await page.evaluate(() => (window.__deadair as unknown as { textures(): { count: number; bytes: number } }).textures());
  const heap = await page.evaluate(() => (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? -1);
  const report = {
    seconds: SECONDS,
    cpuThrottle: 4,
    frames: frames.length,
    meanFps: frames.length / SECONDS,
    p50Ms: pick(0.5),
    p95Ms: pick(0.95),
    p99Ms: pick(0.99),
    maxMs: frames[frames.length - 1] ?? Number.NaN,
    textures: textures.count,
    textureMB: textures.bytes / (1024 * 1024),
    heapMB: heap / (1024 * 1024),
  };
  console.log(`PERF ${JSON.stringify(report)}`);
  writeFileSync(`${screenshotsDir}perf-sandbox.json`, `${JSON.stringify(report, null, 2)}\n`);
  expect(frames.length).toBeGreaterThan(0);
});
