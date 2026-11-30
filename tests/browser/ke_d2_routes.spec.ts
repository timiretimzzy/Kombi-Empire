import { expect, test } from '@playwright/test';

interface KombiAppHandle {
  isReady: () => boolean;
  dismissCampaignLaunchForBenchmark?: () => void;
  setCameraView: (x: number, y: number, z: number, zoom: number, azimuthDeg?: number) => void;
  focusKombiCloseUp: (vehicleId: string, zoom?: number, azimuthDeg?: number) => void;
  setTimeMinutes: (minuteOfDay: number) => void;
  selectRoute: (routeId: string, focusCamera?: boolean) => void;
  selectVehicle: (id: string, focusCamera?: boolean) => void;
  clearSelection: () => void;
  setRouteOverlayEnabled: (enabled: boolean) => void;
  setPerfOverlayVisible: (visible: boolean) => void;
  enterBuildMode: (defId: string) => void;
  confirmBuildAt: (gx: number, gy: number, rot?: 0 | 90 | 180 | 270) => boolean;
  cancelBuildMode: () => void;
  upgradeRank: () => boolean;
  saveNow: () => Promise<void>;
  engine: {
    setPaused: (p: boolean) => void;
    setSpeed: (s: 1 | 2 | 4) => void;
    tick: (dt: number) => void;
    isRouteOwned: (routeId: string) => boolean;
    buyAndInstallVehicleComponent: (vid: string, cid: string) => { ok: boolean };
    getVehicleById: (id: string) =>
      | {
          id: string;
          assignedRouteId: string;
          status: string;
          routeDirection: string;
          currentRoadName: string;
          position: { x: number; y: number };
        }
      | undefined;
    getSnapshot: () => {
      company: { finances: { cash: number } };
    };
  };
}

interface KombiPerfHandle {
  fps: number;
  avgFrameMs: number;
  drawCalls: number;
  steadyDrawCalls: number;
  lastFrameRanShadowPass: boolean;
  shadowPassDrawCalls: number;
  triangles: number;
  geometries: number;
  frameCount: number;
}

test.describe('KE-D2 Road Network & Route Management Browser Verification', () => {
  test('verifies 5-route Harare road network, route acquisition, assignment, dispatch, turnaround, save reload & captures 12 visual review shots', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'chromium',
      'KE-D2 12-shot visual review package captured on Desktop Chrome + Mobile viewport'
    );

    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text());
    });
    page.on('pageerror', (e) => pageErrors.push(e.message));

    const outDir = 'docs/reports/screenshots/ke-d2';

    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/play/');
    await page.waitForFunction(
      () => {
        const w = window as unknown as {
          __KOMBI_APP__?: KombiAppHandle;
          __KOMBI_PERF__?: KombiPerfHandle;
        };
        return Boolean(w.__KOMBI_APP__?.isReady()) && (w.__KOMBI_PERF__?.frameCount ?? 0) >= 8;
      },
      { timeout: 30_000 }
    );

    // This visual benchmark assumes an already-launchable management scene.
    await page.evaluate(() => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__;
      app.dismissCampaignLaunchForBenchmark?.();
    });

    // Pause in crisp morning Harare light for clean overview captures
    const basePerf = await page.evaluate(() => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__;
      app.engine.setPaused(true);
      app.setTimeMinutes(10 * 60 + 20);
      app.setCameraView(0, 0, 0, 0.52, 45);
      return (window as unknown as { __KOMBI_PERF__: KombiPerfHandle }).__KOMBI_PERF__;
    });
    console.log('[PERF_KE_D2_OVERVIEW]', JSON.stringify(basePerf));
    // ADR-007/G5 measure steady Management Mode draw calls. The instantaneous
    // sample can include a shadow-pass frame, so assert the documented metric.
    expect(basePerf.steadyDrawCalls).toBeLessThan(120);
    await page.waitForTimeout(260);

    // 1. Full Harare road network overview
    await page.screenshot({ path: `${outDir}/01_harare_road_network_overview.png` });

    // Open Routes management drawer via real UI nav click
    await page.getByTestId('nav-routes').click();
    await expect(page.getByTestId('routes-network-summary')).toBeVisible();
    await page.waitForTimeout(180);

    // 2–6. Highlight each of the 5 Harare corridors unobstructed on the panoramic 3D road network
    const corridors: [string, string][] = [
      ['mbare-cbd', '02_route_mbare_cbd_highlighted.png'],
      ['glen-view-cbd', '03_route_glen_view_cbd_highlighted.png'],
      ['chitungwiza-cbd', '04_route_chitungwiza_cbd_highlighted.png'],
      ['warren-park-cbd', '05_route_warren_park_cbd_highlighted.png'],
      ['avondale-cbd', '06_route_avondale_cbd_highlighted.png'],
    ];

    for (const [routeId, filename] of corridors) {
      await page.evaluate((rid) => {
        const app = (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__;
        app.selectRoute(rid, false);
        app.setCameraView(-3.5, 0, 0, 0.52, 45);
      }, routeId);
      await page.locator('.nav-btn[data-tab="city"]').click();
      await expect(page.getByTestId('hud-inspector')).toBeVisible();
      await page.waitForTimeout(220);
      await page.screenshot({ path: `${outDir}/${filename}` });
    }

    // Re-open Routes management drawer for Acquisition, Inspection & Assignment UI flows
    await page.getByTestId('nav-routes').click();
    await expect(page.getByTestId('routes-network-summary')).toBeVisible();

    // Verify overlay toggle button works cleanly
    await page.getByTestId('btn-toggle-route-overlay').click();
    await expect(page.getByTestId('btn-toggle-route-overlay')).toContainText('OFF');
    await page.getByTestId('btn-toggle-route-overlay').click();
    await expect(page.getByTestId('btn-toggle-route-overlay')).toContainText('ON');

    // 7. Route acquisition interface (inspect unowned Chitungwiza-CBD)
    await page.getByTestId('route-row-chitungwiza-cbd').click();
    await expect(page.getByTestId('btn-acquire-route')).toBeVisible();
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${outDir}/07_route_acquisition_interface.png` });

    // Acquire Chitungwiza-CBD ($2,800) via UI click and verify authoritative cash & ownership
    const cashBefore = await page.evaluate(
      () => (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__.engine.getSnapshot().company.finances.cash
    );
    await page.getByTestId('btn-acquire-route').click();
    await expect(page.getByTestId('route-ownership-badge')).toContainText('Owned Corridor');
    const cashAfter = await page.evaluate(
      () => (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__.engine.getSnapshot().company.finances.cash
    );
    expect(cashAfter).toBeCloseTo(cashBefore - 2800, 1);
    await page.waitForTimeout(200);

    // 8. Route inspection interface (post-acquisition owned Chitungwiza corridor)
    await page.screenshot({ path: `${outDir}/08_route_inspection_interface.png` });

    // 9. Fleet-to-route assignment interface (assign kombi-1 to Chitungwiza-CBD)
    await page.getByTestId('btn-assign-kombi-1').click();
    await expect(page.getByTestId('assigned-vehicle-kombi-1')).toBeVisible();
    await expect(page.getByTestId('btn-dispatch-kombi-1')).toBeVisible();
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${outDir}/09_fleet_to_route_assignment_interface.png` });

    // Dispatch kombi-1 onto Chitungwiza-CBD via UI click & capture live dispatch confirmation state
    await page.getByTestId('btn-dispatch-kombi-1').click();
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${outDir}/09b_dispatch_state.png` });
    await page.locator('.nav-btn[data-tab="city"]').click();

    // 10. Advance kombi-1 right into the Julius Nyerere / Seke Highway multi-intersection turn!
    const midJourney = await page.evaluate(() => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__;
      app.engine.setPaused(false);
      app.engine.setSpeed(4);
      for (let i = 0; i < 24; i += 1) {
        app.engine.tick(0.1);
      }
      app.engine.setPaused(true);
      app.selectVehicle('kombi-1', false);
      app.focusKombiCloseUp('kombi-1', 1.45, 45);
      return app.engine.getVehicleById('kombi-1');
    });
    expect(midJourney?.assignedRouteId).toBe('chitungwiza-cbd');
    expect(midJourney?.status).toBe('in_transit');
    await page.waitForTimeout(240);
    await page.screenshot({ path: `${outDir}/10_kombi_multi_intersection_navigation.png` });

    // 11. Advance kombi-1 to Chitungwiza Makoni Terminal turnaround & reverse return leg
    const turnaroundState = await page.evaluate(() => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__;
      app.engine.setPaused(false);
      app.engine.setSpeed(4);
      let sawAlighting = false;
      for (let i = 0; i < 320; i += 1) {
        app.engine.tick(0.1);
        const v = app.engine.getVehicleById('kombi-1');
        if (v?.status === 'alighting') {
          sawAlighting = true;
        }
        if (sawAlighting && v?.routeDirection === 'return' && v?.status === 'in_transit') {
          // Advance a few steps into the return leg along Makoni Loop
          for (let j = 0; j < 18; j += 1) app.engine.tick(0.1);
          break;
        }
      }
      app.engine.setPaused(true);
      app.selectVehicle('kombi-1', false);
      app.focusKombiCloseUp('kombi-1', 1.45, 45);
      return {
        sawAlighting,
        vehicle: app.engine.getVehicleById('kombi-1'),
      };
    });
    expect(turnaroundState.sawAlighting).toBe(true);
    expect(turnaroundState.vehicle?.routeDirection).toBe('return');
    await page.waitForTimeout(240);
    await page.screenshot({ path: `${outDir}/11_kombi_destination_turnaround.png` });

    // Verify Save V3 + Page Reload retains Chitungwiza acquisition & kombi-1 assignment
    await page.evaluate(async () => {
      await (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__.saveNow();
    });
    await page.reload();
    await page.waitForFunction(
      () => Boolean((window as unknown as { __KOMBI_APP__?: KombiAppHandle }).__KOMBI_APP__?.isReady()),
      { timeout: 30_000 }
    );
    const persisted = await page.evaluate(() => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__;
      return {
        chitungwizaOwned: app.engine.isRouteOwned('chitungwiza-cbd'),
        kombi1Route: app.engine.getVehicleById('kombi-1')?.assignedRouteId,
      };
    });
    expect(persisted.chitungwizaOwned).toBe(true);
    expect(persisted.kombi1Route).toBe('chitungwiza-cbd');

    // 12. Mobile Routes Interface (390x844) with zero horizontal overflow
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__;
      app.engine.setPaused(true);
      app.clearSelection();
      app.setCameraView(0, 0, 0, 0.48, 45);
    });
    await page.getByTestId('nav-routes').click();
    await expect(page.getByTestId('routes-network-summary')).toBeVisible();
    await page.waitForTimeout(240);

    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    expect(mobileOverflow).toBe(false);
    await page.screenshot({ path: `${outDir}/12_mobile_routes_interface.png` });

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('captures fresh Developed Rank L3 scene with live WebGL performance telemetry (< 120 draw calls)', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'chromium',
      'Developed Rank L3 visual telemetry shot captured on Desktop Chrome'
    );

    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text());
    });
    page.on('pageerror', (e) => pageErrors.push(e.message));

    const outDir = 'docs/reports/screenshots/ke-d2';
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/play/');
    await page.waitForFunction(
      () => {
        const w = window as unknown as {
          __KOMBI_APP__?: KombiAppHandle;
          __KOMBI_PERF__?: KombiPerfHandle;
        };
        return Boolean(w.__KOMBI_APP__?.isReady()) && (w.__KOMBI_PERF__?.frameCount ?? 0) >= 8;
      },
      { timeout: 30_000 }
    );

    const l3Perf = await page.evaluate(async () => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__;
      app.engine.buyAndInstallVehicleComponent('kombi-2', 'wheel_premium_bitone');
      app.engine.buyAndInstallVehicleComponent('kombi-2', 'roof_expedition_rack');
      app.engine.buyAndInstallVehicleComponent('kombi-2', 'bumper_offroad_guard');
      app.engine.buyAndInstallVehicleComponent('kombi-2', 'light_drl_xenon');
      app.engine.buyAndInstallVehicleComponent('kombi-2', 'win_executive_privacy');
      app.engine.buyAndInstallVehicleComponent('kombi-2', 'int_executive_leather');

      app.enterBuildMode('maintenance_workshop');
      app.confirmBuildAt(10, 10, 0);
      app.enterBuildMode('passenger_shelter');
      app.confirmBuildAt(12, 11, 90);
      app.enterBuildMode('commuter_kiosk');
      app.confirmBuildAt(12, 10, 0);
      app.enterBuildMode('security_gate');
      app.confirmBuildAt(10, 12, 0);
      app.cancelBuildMode();

      app.engine.setPaused(false);
      app.engine.setSpeed(4);
      for (let i = 0; i < 140; i += 1) {
        app.engine.tick(0.2);
      }
      const u2 = app.upgradeRank();
      const u3 = app.upgradeRank();

      app.engine.setPaused(true);
      app.setTimeMinutes(10 * 60 + 50);
      app.clearSelection();
      app.setCameraView(3.5, 2.0, 2.0, 1.32, 38);

      for (let i = 0; i < 6; i += 1) {
        await new Promise((r) => requestAnimationFrame(r));
      }
      app.setPerfOverlayVisible(true);
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const snap = app.engine.getSnapshot() as unknown as {
        rank: { level: number };
        placedStructures: { state: string }[];
      };
      return {
        u2,
        u3,
        rankLevel: snap.rank.level,
        opStructs: snap.placedStructures.filter((s) => s.state === 'operational').length,
        perf: (window as unknown as { __KOMBI_PERF__: KombiPerfHandle }).__KOMBI_PERF__,
      };
    });

    await expect(page.getByTestId('hud-perf-overlay')).toBeVisible();
    expect(l3Perf.u2 && l3Perf.u3).toBe(true);
    expect(l3Perf.rankLevel).toBe(3);
    expect(l3Perf.opStructs).toBe(4);
    expect(l3Perf.perf.steadyDrawCalls).toBeLessThan(120);
    console.log('[PERF_KE_D2_DEV_L3_SHOT]', JSON.stringify(l3Perf));
    await page.waitForTimeout(260);
    await page.screenshot({ path: `${outDir}/13_developed_rank_l3_perf_verified.png` });

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
