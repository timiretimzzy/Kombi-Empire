import { expect, test } from '@playwright/test';

interface KombiAppHandle {
  isReady: () => boolean;
  engine: {
    getSnapshot: () => {
      clock: { minuteOfDay: number; speed: number; paused: boolean };
      fleet: { id: string; position: { x: number; y: number } }[];
    };
  };
  threeScene: {
    cameraController: { getTargetZoom: () => number };
  };
  selectVehicle: (id: string, focusCamera?: boolean) => void;
  selectRank: (focusCamera?: boolean) => void;
  clearSelection: () => void;
  setCameraView: (x: number, y: number, z: number, zoom: number, azimuthDeg?: number) => void;
  focusKombiCloseUp: (vehicleId: string, zoom?: number, azimuthDeg?: number) => void;
  setTimeMinutes: (minuteOfDay: number) => void;
}

interface KombiPerfHandle {
  fps: number;
  avgFrameMs: number;
  frameCount: number;
  lastTickMs: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
}

test.describe('Kombi Empire KE-D0-VR Gate A — Three.js 3D Regression & Visual Review', () => {
  test('loads 3D GLB Harare slice, preserves all simulation regressions, measures WebGL perf, and captures 9 review shots', async ({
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

    // Wait for all 13 GLB models & authored PNG textures to load into Three.js
    await page.waitForFunction(
      () => {
        const w = window as unknown as { __KOMBI_APP__?: KombiAppHandle };
        return Boolean(w.__KOMBI_APP__?.isReady());
      },
      { timeout: 25_000 }
    );

    await page.waitForTimeout(900);

    // 1. Regression: verify clock advances, 4x speed works, and 3D kombi moves
    const beforeState = await page.evaluate(() => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__;
      const snap = app.engine.getSnapshot();
      return {
        minute: snap.clock.minuteOfDay,
        pos: { ...snap.fleet[0].position },
      };
    });

    await page.getByTestId('btn-speed-4').click();
    await page.waitForTimeout(850);

    const afterFastState = await page.evaluate(() => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__;
      const snap = app.engine.getSnapshot();
      return {
        minute: snap.clock.minuteOfDay,
        speed: snap.clock.speed,
        pos: { ...snap.fleet[0].position },
      };
    });

    expect(afterFastState.speed).toBe(4);
    expect(afterFastState.minute).toBeGreaterThan(beforeState.minute + 8);
    expect(
      Math.hypot(
        afterFastState.pos.x - beforeState.pos.x,
        afterFastState.pos.y - beforeState.pos.y
      )
    ).toBeGreaterThan(0.4);

    // 2. Regression: Pause freezes clock cleanly
    await page.getByTestId('btn-pause').click();
    const pausedAt = await page.evaluate(() => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__;
      return app.engine.getSnapshot().clock;
    });
    expect(pausedAt.paused).toBe(true);
    await page.waitForTimeout(400);
    const pausedAfter = await page.evaluate(() => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__;
      return app.engine.getSnapshot().clock.minuteOfDay;
    });
    expect(pausedAfter).toBe(pausedAt.minuteOfDay);

    // Resume at 1x
    await page.getByTestId('btn-speed-1').click();

    // 3. Regression: Orthographic camera zoom controls
    const zoomBefore = await page.evaluate(() => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__;
      return app.threeScene.cameraController.getTargetZoom();
    });
    await page.getByTestId('btn-zoom-in').click();
    const zoomAfter = await page.evaluate(() => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__;
      return app.threeScene.cameraController.getTargetZoom();
    });
    expect(zoomAfter).toBeGreaterThan(zoomBefore);
    await page.getByTestId('btn-cam-reset').click();

    // 4. Regression: Raycast / Rank Selection & Kombi Selection Inspector
    await page.getByTestId('nav-rank').click();
    await expect(page.getByTestId('hud-inspector')).toBeVisible();
    await expect(page.getByTestId('inspector-title')).toContainText('Mbare–CBD Central Rank');

    await page.getByTestId('nav-fleet').click();
    await page.locator('[data-select-vehicle="kombi-1"]').click();
    await expect(page.getByTestId('inspector-title')).toContainText('Mbare Express');

    // 5. Capture Formal 9-Shot Visual Review Package on Desktop Chrome (1440x900)
    if (testInfo.project.name === 'chromium') {
      const shotDir = 'docs/reports/screenshots/ke-d0-vr';

      // Pause cleanly during studio framing so every shot is razor-sharp & reproducible
      await page.getByTestId('btn-pause').click();
      await page.evaluate(() => {
        const app = (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__;
        app.setTimeMinutes(10 * 60 + 45); // Bright Harare highveld sun (10:45 AM)
        app.clearSelection();
      });
      // Close fleet drawer if open
      const closeDrawer = page.locator('[data-close-drawer]');
      if (await closeDrawer.isVisible()) {
        await closeDrawer.click();
      }

      // Shot 1: Full Rank Overview
      await page.evaluate(() => {
        const app = (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__;
        app.setCameraView(-1.0, 1.5, -2.0, 1.15, 38);
      });
      await page.waitForTimeout(250);
      await page.screenshot({ path: `${shotDir}/01_rank_overview.png` });

      // Shot 2: Close-up of Commuter Rank (trusses, canopy, bays, marshal office, benches, barriers)
      await page.evaluate(() => {
        const app = (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__;
        app.setCameraView(-2.5, 2.2, -7.8, 2.55, 28);
      });
      await page.waitForTimeout(250);
      await page.screenshot({ path: `${shotDir}/02_rank_closeup.png` });

      // Shot 3: Close-up of Hero Toyota HiAce Kombi (body, wheels, mirrors, interior seats, roof rack, plates)
      await page.evaluate(() => {
        const app = (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__;
        app.focusKombiCloseUp('kombi-1', 4.1, 35);
      });
      await page.waitForTimeout(250);
      await page.screenshot({ path: `${shotDir}/03_kombi_closeup.png` });

      // Shot 4: Close-up of the 3 Distinct Harare Commercial Buildings
      await page.evaluate(() => {
        const app = (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__;
        app.setCameraView(-1.0, 4.5, -14.8, 1.85, 26);
      });
      await page.waitForTimeout(250);
      await page.screenshot({ path: `${shotDir}/04_buildings_closeup.png` });

      // Shot 5: Animated Pedestrians & Queuing Commuters Scene
      await page.evaluate(() => {
        const app = (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__;
        app.setCameraView(0.5, 1.0, -7.0, 3.6, 22);
      });
      await page.waitForTimeout(250);
      await page.screenshot({ path: `${shotDir}/05_pedestrian_scene.png` });

      // Shot 6: Environmental Details (Mbare market stalls, produce crates, umbrellas, jacarandas, billboard)
      await page.evaluate(() => {
        const app = (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__;
        app.setCameraView(-6.0, 1.4, 7.2, 2.45, 36);
      });
      await page.waitForTimeout(250);
      await page.screenshot({ path: `${shotDir}/06_environment_details.png` });

      // Shot 7: Vehicle Selection Inspector + 3D Route Ribbon
      await page.evaluate(() => {
        const app = (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__;
        app.selectVehicle('kombi-1', false);
        app.focusKombiCloseUp('kombi-1', 2.05, 42);
      });
      await page.waitForTimeout(250);
      await page.screenshot({ path: `${shotDir}/07_vehicle_inspector.png` });

      // Shot 8: Daytime Highveld Lighting (12:15 PM)
      await page.evaluate(() => {
        const app = (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__;
        app.clearSelection();
        app.setTimeMinutes(12 * 60 + 15);
        app.setCameraView(-1.0, 1.5, -2.5, 1.32, 42);
      });
      await page.waitForTimeout(250);
      await page.screenshot({ path: `${shotDir}/08_daytime_lighting.png` });

      // Shot 9: Evening Twilight Lighting (18:55 PM — glowing headlights & warm streetlamp pools)
      await page.evaluate(() => {
        const app = (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__;
        app.setTimeMinutes(18 * 60 + 55);
        app.setCameraView(-1.0, 1.5, -2.5, 1.32, 42);
      });
      await page.waitForTimeout(250);
      await page.screenshot({ path: `${shotDir}/09_evening_lighting.png` });

      // Resume live simulation for save & perf verification
      await page.evaluate(() => {
        const app = (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__;
        app.setTimeMinutes(8 * 60 + 30);
      });
      await page.getByTestId('btn-speed-1').click();
    }

    // 6. Regression: Save game to IndexedDB and verify persistence survives reload
    const savedTimeBeforeClick = await page.evaluate(() => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__;
      return app.engine.getSnapshot().clock.minuteOfDay;
    });
    await page.getByTestId('btn-save').click();
    await page.waitForTimeout(350);

    await page.reload();
    await page.waitForFunction(
      () => {
        const w = window as unknown as { __KOMBI_APP__?: KombiAppHandle };
        return Boolean(w.__KOMBI_APP__?.isReady());
      },
      { timeout: 25_000 }
    );
    await page.waitForTimeout(450);

    const restoredTime = await page.evaluate(() => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__;
      return app.engine.getSnapshot().clock.minuteOfDay;
    });
    expect(restoredTime).toBeGreaterThanOrEqual(savedTimeBeforeClick - 0.5);

    // 7. Collect real Three.js WebGL performance & GPU memory telemetry
    await page.waitForTimeout(1200);
    const perf = await page.evaluate(() => {
      return (window as unknown as { __KOMBI_PERF__: KombiPerfHandle }).__KOMBI_PERF__;
    });
    console.log(
      `[PERF_3D][${testInfo.project.name}] fps=${perf.fps} avgFrameMs=${perf.avgFrameMs} simTickMs=${perf.lastTickMs} drawCalls=${perf.drawCalls} tris=${perf.triangles} geos=${perf.geometries} tex=${perf.textures} frames=${perf.frameCount}`
    );
    expect(perf.frameCount).toBeGreaterThan(8);
    expect(perf.triangles).toBeGreaterThan(2000);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
