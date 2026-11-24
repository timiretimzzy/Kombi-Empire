import { expect, test } from '@playwright/test';

test.describe('Kombi Empire KE-D0 Browser Smoke Tests', () => {
  test('renders Harare isometric city, runs simulation controls, selects kombi & rank, and persists save', async ({
    page,
  }, testInfo) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    await page.goto('/');
    await expect(page.locator('#game-canvas')).toBeVisible();
    await expect(page.getByTestId('hud-cash')).toBeVisible();
    await expect(page.getByTestId('hud-clock')).toBeVisible();

    // Let renderer warm up and run ~1.2s of live animation
    await page.waitForTimeout(1200);

    // 1. Verify Canvas is actively painted (non-blank pixels)
    const canvasCheck = await page.evaluate(() => {
      const c = document.getElementById('game-canvas') as HTMLCanvasElement;
      const ctx = c.getContext('2d')!;
      const data = ctx.getImageData(
        Math.floor(c.width / 2) - 50,
        Math.floor(c.height / 2) - 50,
        100,
        100
      ).data;
      let nonZero = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] + data[i + 1] + data[i + 2] > 30) nonZero += 1;
      }
      return { width: c.width, height: c.height, nonZero };
    });
    expect(canvasCheck.width).toBeGreaterThan(200);
    expect(canvasCheck.nonZero).toBeGreaterThan(500);

    // 2. Verify clock advances live and kombi moves
    const beforeState = await page.evaluate(() => {
      const app = (window as unknown as { __KOMBI_APP__: { engine: { getSnapshot: () => { clock: { minuteOfDay: number }; fleet: { position: { x: number; y: number } }[] } } } }).__KOMBI_APP__;
      const snap = app.engine.getSnapshot();
      return {
        minute: snap.clock.minuteOfDay,
        pos: { ...snap.fleet[0].position },
      };
    });

    await page.getByTestId('btn-speed-4').click();
    await page.waitForTimeout(900);

    const afterFastState = await page.evaluate(() => {
      const app = (window as unknown as { __KOMBI_APP__: { engine: { getSnapshot: () => { clock: { minuteOfDay: number; speed: number }; fleet: { position: { x: number; y: number } }[] } } } }).__KOMBI_APP__;
      const snap = app.engine.getSnapshot();
      return {
        minute: snap.clock.minuteOfDay,
        speed: snap.clock.speed,
        pos: { ...snap.fleet[0].position },
      };
    });

    expect(afterFastState.speed).toBe(4);
    expect(afterFastState.minute).toBeGreaterThan(beforeState.minute + 10);
    expect(
      Math.hypot(
        afterFastState.pos.x - beforeState.pos.x,
        afterFastState.pos.y - beforeState.pos.y
      )
    ).toBeGreaterThan(0.5);

    // 3. Verify Pause freezes clock cleanly
    await page.getByTestId('btn-pause').click();
    const pausedAt = await page.evaluate(() => {
      const app = (window as unknown as { __KOMBI_APP__: { engine: { getSnapshot: () => { clock: { minuteOfDay: number; paused: boolean } } } } }).__KOMBI_APP__;
      return app.engine.getSnapshot().clock;
    });
    expect(pausedAt.paused).toBe(true);
    await page.waitForTimeout(450);
    const pausedAfter = await page.evaluate(() => {
      const app = (window as unknown as { __KOMBI_APP__: { engine: { getSnapshot: () => { clock: { minuteOfDay: number } } } } }).__KOMBI_APP__;
      return app.engine.getSnapshot().clock.minuteOfDay;
    });
    expect(pausedAfter).toBe(pausedAt.minuteOfDay);

    // Resume at 1x
    await page.getByTestId('btn-speed-1').click();

    // 4. Verify Camera Zoom controls work
    const zoomBefore = await page.evaluate(() => {
      return (window as unknown as { __KOMBI_APP__: { camera: { getTargetZoom: () => number } } }).__KOMBI_APP__.camera.getTargetZoom();
    });
    await page.getByTestId('btn-zoom-in').click();
    const zoomAfter = await page.evaluate(() => {
      return (window as unknown as { __KOMBI_APP__: { camera: { getTargetZoom: () => number } } }).__KOMBI_APP__.camera.getTargetZoom();
    });
    expect(zoomAfter).toBeGreaterThan(zoomBefore);
    await page.getByTestId('btn-cam-reset').click();

    // 5. Capture primary Harare overview screenshot on Desktop Chrome & Mobile WebKit
    if (testInfo.project.name === 'chromium') {
      await page.waitForTimeout(350);
      await page.screenshot({
        path: 'docs/reports/screenshots/ke-d0-harare-overview.png',
      });
    } else if (testInfo.project.name === 'webkit-mobile') {
      await page.waitForTimeout(350);
      await page.screenshot({
        path: 'docs/reports/screenshots/ke-d0-mobile-webkit.png',
      });
    }

    // 6. Test direct canvas click on Central Commuter Rank canopy
    const rankScreenPt = await page.evaluate(() => {
      const app = (window as unknown as {
        __KOMBI_APP__: {
          camera: { getTransform: () => { panX: number; panY: number; zoom: number; viewportWidth: number; viewportHeight: number } };
        };
      }).__KOMBI_APP__;
      const cam = app.camera.getTransform();
      // Center of Central Kombi Rank canopy footprint (8.8, 6.8, elevation 22px)
      const isoX = (8.8 - 6.8) * 38;
      const isoY = (8.8 + 6.8) * 19;
      return {
        x: (isoX - cam.panX) * cam.zoom + cam.viewportWidth / 2,
        y: (isoY - 22 - cam.panY) * cam.zoom + cam.viewportHeight / 2,
      };
    });
    await page.mouse.click(rankScreenPt.x, rankScreenPt.y);
    await expect(page.getByTestId('hud-inspector')).toBeVisible();
    await expect(page.getByTestId('inspector-title')).toContainText('Mbare–CBD Central Rank');

    if (testInfo.project.name === 'chromium') {
      await page.waitForTimeout(350);
      await page.screenshot({
        path: 'docs/reports/screenshots/ke-d0-rank-inspector.png',
      });
    }

    // 7. Select Kombi via Fleet drawer -> Inspector opens with live telemetry
    await page.getByTestId('nav-fleet').click();
    await page.locator('[data-select-vehicle="kombi-1"]').click();
    await expect(page.getByTestId('hud-inspector')).toBeVisible();
    await expect(page.getByTestId('inspector-title')).toContainText('Mbare Express');

    if (testInfo.project.name === 'chromium') {
      await page.waitForTimeout(350);
      await page.screenshot({
        path: 'docs/reports/screenshots/ke-d0-kombi-inspector.png',
      });
    }

    // 8. Save game to IndexedDB and verify persistence survives reload
    await page.getByTestId('btn-save').click();
    await page.waitForTimeout(300);
    const savedTimeBeforeReload = await page.evaluate(() => {
      return (window as unknown as { __KOMBI_APP__: { engine: { getSnapshot: () => { clock: { minuteOfDay: number } } } } }).__KOMBI_APP__.engine.getSnapshot().clock.minuteOfDay;
    });

    await page.reload();
    await page.waitForTimeout(500);
    const restoredTime = await page.evaluate(() => {
      return (window as unknown as { __KOMBI_APP__: { engine: { getSnapshot: () => { clock: { minuteOfDay: number } } } } }).__KOMBI_APP__.engine.getSnapshot().clock.minuteOfDay;
    });
    expect(restoredTime).toBeGreaterThanOrEqual(savedTimeBeforeReload - 1);

    // 9. Collect real FPS & frame-time telemetry
    await page.waitForTimeout(800);
    const perf = await page.evaluate(() => {
      return (window as unknown as { __KOMBI_PERF__: { fps: number; avgFrameMs: number; frameCount: number; lastTickMs: number } }).__KOMBI_PERF__;
    });
    console.log(
      `[PERF][${testInfo.project.name}] fps=${perf.fps} avgFrameMs=${perf.avgFrameMs} lastTickMs=${perf.lastTickMs} frames=${perf.frameCount}`
    );
    expect(perf.frameCount).toBeGreaterThan(15);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
