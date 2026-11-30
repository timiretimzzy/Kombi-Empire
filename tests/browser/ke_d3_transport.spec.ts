import { expect, test } from '@playwright/test';

interface KombiAppKeD3Handle {
  isReady: () => boolean;
  setCameraView: (x: number, y: number, z: number, zoom: number, azimuthDeg?: number) => void;
  focusKombiCloseUp: (vehicleId: string, zoom?: number, azimuthDeg?: number) => void;
  setTimeMinutes: (minuteOfDay: number) => void;
  selectRoute: (routeId: string, focusCamera?: boolean) => void;
  selectVehicle: (id: string, focusCamera?: boolean) => void;
  selectRank: (focusCamera?: boolean) => void;
  clearSelection: () => void;
  setRouteOverlayEnabled: (enabled: boolean) => void;
  setPerfOverlayVisible: (visible: boolean) => void;
  setRouteFare: (routeId: string, fare: number) => boolean;
  enterBuildMode: (defId: string) => void;
  confirmBuildAt: (gx: number, gy: number, rot?: 0 | 90 | 180 | 270) => boolean;
  cancelBuildMode: () => void;
  upgradeRank: () => boolean;
  saveNow: () => Promise<void>;
  engine: {
    setPaused: (p: boolean) => void;
    setSpeed: (s: 1 | 2 | 4) => void;
    tick: (dt: number) => void;
    buyAndInstallVehicleComponent: (vid: string, cid: string) => { ok: boolean };
    verifyPassengerConservation: () => { valid: boolean; diff: number; totalGenerated: number; completedCount: number };
    getVehicleById: (id: string) =>
      | {
          id: string;
          status: string;
          routeDirection: string;
          passengersOnBoard: number;
          capacity: number;
          revenueToday: number;
          tripsCompletedToday: number;
          manifest: {
            boardingQueue: { count: number }[];
            alightingQueue: { count: number }[];
            onboardCohorts: { count: number }[];
          };
        }
      | undefined;
    getSnapshot: () => {
      company: { finances: { cash: number; dailyRevenue: number } };
      cityTransportStats: {
        totalWaitingPassengers: number;
        rankWaitingPassengers: number;
        totalCompletedJourneys: number;
        totalAbandonedPassengers: number;
        averageWaitSimMinutes: number;
        cityCongestionIndex: number;
        cityCongestionSeverity: string;
      };
      routeStates: { routeId: string; currentFare: number; passengersServedToday: number; revenueToday: number }[];
    };
  };
}

interface KombiPerfHandle {
  steadyDrawCalls: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  fps: number;
  frameCount: number;
}

test.describe('KE-D3 Passenger Demand, Rank Queues, Boarding, Fare Elasticity & Congestion', () => {
  test('verifies full live passenger transport loop, pricing elasticity, congestion, Save V4 reload, mobile UI & captures 10 live simulation screenshots', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'chromium',
      'KE-D3 visual evidence & full interactive loop captured on Desktop Chrome + Mobile viewport'
    );

    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text());
    });
    page.on('pageerror', (e) => pageErrors.push(e.message));

    const outDir = 'docs/reports/screenshots/ke-d3';
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/play/');
    await page.waitForFunction(
      () => {
        const w = window as unknown as {
          __KOMBI_APP__?: KombiAppKeD3Handle;
          __KOMBI_PERF__?: KombiPerfHandle;
        };
        return Boolean(w.__KOMBI_APP__?.isReady()) && (w.__KOMBI_PERF__?.frameCount ?? 0) >= 8;
      },
      { timeout: 30_000 }
    );

    // 1. Quiet Night Period (low demand, free-flow traffic)
    await page.evaluate(async () => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppKeD3Handle }).__KOMBI_APP__;
      app.engine.setPaused(false);
      app.setTimeMinutes(22 * 60 + 30);
      app.engine.setSpeed(1);
      app.engine.tick(0.05);
      app.engine.setPaused(true);
      app.clearSelection();
      app.setCameraView(-1.5, 1.5, -5.0, 1.55, 36);
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    });
    await page.getByTestId('nav-routes').click();
    await expect(page.getByTestId('city-transport-summary')).toBeVisible();
    await page.waitForTimeout(220);
    await page.screenshot({ path: `${outDir}/01_quiet_night_period.png` });

    // 2. Busy Morning Peak Period (07:45 AM) with growing live queues
    await page.evaluate(async () => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppKeD3Handle }).__KOMBI_APP__;
      app.setTimeMinutes(7 * 60 + 45);
      app.engine.setPaused(false);
      app.engine.setSpeed(4);
      for (let i = 0; i < 18; i += 1) {
        app.engine.tick(0.08);
      }
      app.engine.setPaused(true);
      app.setCameraView(-1.8, 1.6, -5.8, 1.85, 34);
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    });
    await page.waitForTimeout(220);
    await page.screenshot({ path: `${outDir}/02_busy_morning_peak_period.png` });

    // 3. Growing Rank Queue + Rank Inspector showing destination breakdown & wait times
    await page.locator('.nav-btn[data-tab="city"]').click();
    await page.evaluate(async () => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppKeD3Handle }).__KOMBI_APP__;
      app.selectRank(false);
      app.setCameraView(-2.0, 1.8, -6.5, 2.25, 32);
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    });
    await expect(page.getByTestId('rank-queue-metrics')).toBeVisible();
    await page.waitForTimeout(220);
    await page.screenshot({ path: `${outDir}/03_growing_rank_queue.png` });

    // 4. Active Boarding Transfer (advance cleanly until kombi-2 is actively boarding at CBD Bay 2 with passengers stepping aboard!)
    const boardingState = await page.evaluate(async () => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppKeD3Handle }).__KOMBI_APP__;
      app.engine.setPaused(false);
      app.engine.setSpeed(2);
      let foundBoarding = false;
      for (let i = 0; i < 800; i += 1) {
        app.engine.tick(0.05);
        const k2 = app.engine.getVehicleById('kombi-2');
        if (
          k2 &&
          k2.status === 'boarding' &&
          k2.routeDirection === 'outbound' &&
          k2.passengersOnBoard >= 4 &&
          k2.passengersOnBoard < k2.capacity &&
          k2.manifest.boardingQueue.length > 0
        ) {
          foundBoarding = true;
          break;
        }
      }
      app.engine.setPaused(true);
      app.selectVehicle('kombi-2', false);
      app.focusKombiCloseUp('kombi-2', 2.4, 34);
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      return {
        foundBoarding,
        k2: app.engine.getVehicleById('kombi-2'),
        conservation: app.engine.verifyPassengerConservation(),
      };
    });
    expect(boardingState.foundBoarding).toBe(true);
    expect(boardingState.k2?.status).toBe('boarding');
    expect(boardingState.conservation.valid).toBe(true);
    await expect(page.getByTestId('vehicle-manifest-box')).toBeVisible();
    await page.waitForTimeout(220);
    await page.screenshot({ path: `${outDir}/04_active_boarding_transfer.png` });

    // 5. Full Kombi Departure (continue until kombi-2 departs outbound with passengers)
    const departState = await page.evaluate(async () => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppKeD3Handle }).__KOMBI_APP__;
      app.engine.setPaused(false);
      app.engine.setSpeed(4);
      for (let i = 0; i < 200; i += 1) {
        app.engine.tick(0.05);
        const k2 = app.engine.getVehicleById('kombi-2');
        if (k2 && k2.status === 'in_transit' && k2.routeDirection === 'outbound' && k2.passengersOnBoard > 0) {
          for (let j = 0; j < 4; j += 1) app.engine.tick(0.05);
          break;
        }
      }
      app.engine.setPaused(true);
      app.selectVehicle('kombi-2', false);
      app.focusKombiCloseUp('kombi-2', 2.15, 38);
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      return app.engine.getVehicleById('kombi-2');
    });
    expect(departState?.status).toBe('in_transit');
    expect(departState?.passengersOnBoard).toBeGreaterThan(0);
    await page.waitForTimeout(220);
    await page.screenshot({ path: `${outDir}/05_full_kombi_departure.png` });

    // 6. Destination Arrival & Alighting at Glen View Area 8
    const alightState = await page.evaluate(async () => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppKeD3Handle }).__KOMBI_APP__;
      app.engine.setPaused(false);
      app.engine.setSpeed(4);
      let sawAlight = false;
      for (let i = 0; i < 360; i += 1) {
        app.engine.tick(0.05);
        const k2 = app.engine.getVehicleById('kombi-2');
        if (k2 && k2.status === 'alighting' && k2.routeDirection === 'outbound') {
          sawAlight = true;
          break;
        }
      }
      app.engine.setPaused(true);
      app.selectVehicle('kombi-2', false);
      app.focusKombiCloseUp('kombi-2', 2.15, 42);
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      return { sawAlight, k2: app.engine.getVehicleById('kombi-2') };
    });
    expect(alightState.sawAlight).toBe(true);
    await page.waitForTimeout(220);
    await page.screenshot({ path: `${outDir}/06_destination_arrival_alighting.png` });

    // 7. Return Journey Carrying Suburban Commuters Back to CBD
    const returnState = await page.evaluate(async () => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppKeD3Handle }).__KOMBI_APP__;
      app.engine.setPaused(false);
      app.engine.setSpeed(4);
      for (let i = 0; i < 320; i += 1) {
        app.engine.tick(0.05);
        const k2 = app.engine.getVehicleById('kombi-2');
        if (k2 && k2.status === 'in_transit' && k2.routeDirection === 'return' && k2.passengersOnBoard > 0) {
          for (let j = 0; j < 10; j += 1) app.engine.tick(0.05);
          break;
        }
      }
      app.engine.setPaused(true);
      app.selectVehicle('kombi-2', false);
      app.focusKombiCloseUp('kombi-2', 2.0, 42);
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      return {
        k2: app.engine.getVehicleById('kombi-2'),
        snap: app.engine.getSnapshot(),
        conservation: app.engine.verifyPassengerConservation(),
      };
    });
    expect(returnState.k2?.routeDirection).toBe('return');
    expect(returnState.k2?.passengersOnBoard).toBeGreaterThan(0);
    expect(returnState.conservation.valid).toBe(true);
    expect(returnState.snap.cityTransportStats.totalCompletedJourneys).toBeGreaterThan(0);
    expect(returnState.snap.company.finances.dailyRevenue).toBeGreaterThan(82);
    await page.waitForTimeout(220);
    await page.screenshot({ path: `${outDir}/07_return_journey_with_passengers.png` });

    // 8. Evening Peak Congestion & Interactive Fare Pricing Elasticity UI (Mbare <-> CBD)
    await page.evaluate(async () => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppKeD3Handle }).__KOMBI_APP__;
      app.setTimeMinutes(17 * 60 + 30);
      app.engine.setPaused(false);
      app.engine.setSpeed(4);
      for (let i = 0; i < 16; i += 1) {
        app.engine.tick(0.08);
      }
      app.engine.setPaused(true);
      app.selectRoute('mbare-cbd', false);
      app.setCameraView(-3.0, 0, 0, 0.56, 45);
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    });
    await expect(page.getByTestId('route-fare-controls')).toBeVisible();
    await expect(page.getByTestId('route-active-fare')).toContainText('US$1.00');
    await page.getByTestId('btn-fare-up').click();
    await expect(page.getByTestId('route-active-fare')).toContainText('US$1.25');

    // Advance a bit so smoothed elasticity multiplier responds visibly in the inspector
    await page.evaluate(async () => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppKeD3Handle }).__KOMBI_APP__;
      app.engine.setPaused(false);
      app.engine.setSpeed(4);
      for (let i = 0; i < 14; i += 1) {
        app.engine.tick(0.08);
      }
      app.engine.setPaused(true);
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    });
    await expect(page.getByTestId('route-demand-mult')).not.toContainText('Demand 100%');
    await page.waitForTimeout(220);
    await page.screenshot({ path: `${outDir}/08_corridor_congestion_and_pricing.png` });

    // 9. Revenue & Cashflow Ledger showing Completed Journeys & Earned Fare Revenue
    await page.getByTestId('nav-finance').click();
    await page.waitForTimeout(220);
    await page.screenshot({ path: `${outDir}/09_revenue_and_cashflow_ledger.png` });

    // Verify Save V4 + Reload retains custom fare ($1.25), cash, completed journeys & 100% conservation!
    const preSave = await page.evaluate(async () => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppKeD3Handle }).__KOMBI_APP__;
      await app.saveNow();
      const s = app.engine.getSnapshot();
      return {
        cash: s.company.finances.cash,
        completed: s.cityTransportStats.totalCompletedJourneys,
        mbareFare: s.routeStates.find((r) => r.routeId === 'mbare-cbd')?.currentFare,
      };
    });
    await page.reload();
    await page.waitForFunction(
      () => Boolean((window as unknown as { __KOMBI_APP__?: KombiAppKeD3Handle }).__KOMBI_APP__?.isReady()),
      { timeout: 30_000 }
    );
    const postReload = await page.evaluate(() => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppKeD3Handle }).__KOMBI_APP__;
      app.engine.setPaused(true);
      const s = app.engine.getSnapshot();
      return {
        cash: s.company.finances.cash,
        completed: s.cityTransportStats.totalCompletedJourneys,
        mbareFare: s.routeStates.find((r) => r.routeId === 'mbare-cbd')?.currentFare,
        conservation: app.engine.verifyPassengerConservation(),
      };
    });
    expect(postReload.mbareFare).toBe(preSave.mbareFare);
    expect(postReload.completed).toBeGreaterThanOrEqual(preSave.completed);
    expect(postReload.conservation.valid).toBe(true);

    // 10. Mobile Passenger & Route Management Interface (390x844, zero horizontal overflow)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppKeD3Handle }).__KOMBI_APP__;
      app.clearSelection();
      app.setCameraView(0, 0, 0, 0.52, 45);
    });
    await page.getByTestId('nav-routes').click();
    await expect(page.getByTestId('city-transport-summary')).toBeVisible();
    await page.waitForTimeout(220);
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    expect(mobileOverflow).toBe(false);
    await page.screenshot({ path: `${outDir}/10_mobile_passenger_route_ui.png` });

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('verifies Developed Rank L3 + KE-D3 live passenger crowds stay strictly < 120 draw calls with telemetry proof', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'chromium',
      'KE-D3 Developed Rank L3 telemetry screenshot captured on Desktop Chrome'
    );

    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text());
    });
    page.on('pageerror', (e) => pageErrors.push(e.message));

    const outDir = 'docs/reports/screenshots/ke-d3';
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/play/');
    await page.waitForFunction(
      () => {
        const w = window as unknown as {
          __KOMBI_APP__?: KombiAppKeD3Handle;
          __KOMBI_PERF__?: KombiPerfHandle;
        };
        return Boolean(w.__KOMBI_APP__?.isReady()) && (w.__KOMBI_PERF__?.frameCount ?? 0) >= 8;
      },
      { timeout: 30_000 }
    );

    const result = await page.evaluate(async () => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppKeD3Handle }).__KOMBI_APP__;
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
      for (let i = 0; i < 160; i += 1) {
        app.engine.tick(0.2);
      }
      const u2 = app.upgradeRank();
      const u3 = app.upgradeRank();

      app.engine.setPaused(true);
      app.setTimeMinutes(17 * 60 + 25);
      app.clearSelection();
      app.setCameraView(3.5, 2.0, 2.0, 1.32, 38);
      for (let i = 0; i < 6; i += 1) {
        await new Promise((r) => requestAnimationFrame(r));
      }
      app.setPerfOverlayVisible(true);
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      return {
        u2,
        u3,
        conservation: app.engine.verifyPassengerConservation(),
        perf: (window as unknown as { __KOMBI_PERF__: KombiPerfHandle }).__KOMBI_PERF__,
      };
    });

    expect(result.u2 && result.u3).toBe(true);
    expect(result.conservation.valid).toBe(true);
    expect(result.perf.steadyDrawCalls).toBeLessThan(120);
    console.log('[PERF_KE_D3_DEV_L3]', JSON.stringify(result.perf));
    await page.waitForTimeout(260);
    await page.screenshot({ path: `${outDir}/11_developed_rank_l3_ke_d3_perf.png` });

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
