import { expect, test } from '@playwright/test';

async function waitForSceneReady(page: import('@playwright/test').Page): Promise<void> {
  await page.waitForFunction(
    () =>
      Boolean((window as unknown as { __KOMBI_APP__?: { isReady?: () => boolean } }).__KOMBI_APP__?.isReady?.()) &&
      ((window as unknown as { __KOMBI_PERF__?: { frameCount?: number } }).__KOMBI_PERF__?.frameCount ?? 0) >= 6,
    undefined,
    { timeout: 25000 }
  );
  await page.waitForTimeout(300);
}

test.describe('KE-D14 Living Harare 3D World, Instanced Traffic & Lighting Verification', () => {
  test('verifies 2-DC ambient Harare traffic, batched district dressing, golden-hour dusk lighting & < 120 DC budget', async ({
    page,
  }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/play/');
    await waitForSceneReady(page);

    const isDesktopChrome = testInfo.project.name === 'chromium';

    // Verify AmbientTraffic3D group is live in scene with exactly 2 instanced meshes
    const diag = await page.evaluate(() => {
      const app = window.__KOMBI_APP__!;
      app.setPerfOverlayVisible(true);
      return app.getRenderDiagnostics();
    });
    const trafficGroup = diag.groups.find((g) => g.name === 'HarareAmbientTraffic3D');
    expect(trafficGroup).toBeDefined();
    expect(trafficGroup?.visibleMeshes).toBe(2);
    expect(diag.steadyDrawCalls).toBeLessThan(120);

    // 1. Midday wide overview in City Focus Mode showing lively Harare streets + ambient traffic
    await page.evaluate(() => {
      const app = window.__KOMBI_APP__!;
      app.setTimeMinutes(10 * 60 + 15);
      app.setCameraView(0, 0, 0, 0.82, 45);
    });
    await page.getByTestId('btn-toggle-hud-focus').click();
    await page.waitForTimeout(400);

    if (isDesktopChrome) {
      await page.screenshot({
        path: 'docs/reports/screenshots/ke-d14/01_harare_living_world_midday_traffic.png',
      });
    }

    // 2. Warm Harare Golden Hour / Dusk (17:45) with streetlamp pools & vehicle headlights glowing
    await page.evaluate(() => {
      const app = window.__KOMBI_APP__!;
      app.setTimeMinutes(17 * 60 + 45);
      app.engine.setSpeed(2);
      for (let i = 0; i < 20; i += 1) app.engine.tick(0.1);
    });
    await page.waitForTimeout(450);

    if (isDesktopChrome) {
      await page.screenshot({
        path: 'docs/reports/screenshots/ke-d14/02_harare_golden_hour_lamps_traffic.png',
      });
    }

    const finalPerf = await page.evaluate(() => window.__KOMBI_PERF__?.steadyDrawCalls ?? 999);
    expect(finalPerf).toBeLessThan(120);
    expect(errors).toEqual([]);
  });
});
