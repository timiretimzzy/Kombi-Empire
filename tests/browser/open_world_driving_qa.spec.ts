import { expect, test } from '@playwright/test';

const SHOT_DIR = 'docs/reports/screenshots/ke-vd2/game';

test.describe('KE-VD2 Real 1:1 Harare OpenStreetMap World & Multi-District Visual QA', () => {
  test('loads real Geofabrik OSM road sectors, drives in 1:1 Harare across multiple districts, cockpit wheel, missions, night/rain & mobile touch controls', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    const errors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    page.on('pageerror', (e) => errors.push(e.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/play/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(
      () =>
        Boolean(window.__KOMBI_APP__?.isReady()) &&
        (window.__KOMBI_PERF__?.frameCount ?? 0) >= 8,
      { timeout: 35_000 }
    );

    // Dismiss/start fresh-device opening modal cleanly
    const startFreshBtn = page.getByTestId('btn-start-fresh-campaign');
    if (await startFreshBtn.isVisible()) {
      await startFreshBtn.click();
      await page.waitForTimeout(250);
    }

    // 1. Enter Open-World Real Harare Driving Mode & await full Geofabrik OSM manifest + CBD sectors!
    await page.getByTestId('btn-drive-top').click();
    await page.waitForFunction(() => Boolean(window.__KOMBI_APP__?.isDrivingMode()), {
      timeout: 15_000,
    });
    const osmStatus = await page.evaluate(() => window.__KOMBI_APP__!.ensureDrivingOsmReady());
    expect(osmStatus.osmHydrated).toBe(true);
    expect(osmStatus.loadedSegments).toBeGreaterThan(6000);
    expect(osmStatus.loadedSectors).toBeGreaterThanOrEqual(1);
    await page.waitForTimeout(550);

    // Capture 01: Real Harare CBD OSM Street (Chase Cam + real OSM minimap + Dijkstra GPS ribbon!)
    await page.screenshot({ path: `${SHOT_DIR}/01_cbd_real_osm_chase.png` });

    // 2. Drive physically along the real Harare CBD OSM street!
    const before = await page.evaluate(() => {
      const s = window.__KOMBI_APP__!.getDrivingSession()!;
      return { x: s.physics.x, z: s.physics.z, fuel: s.getVehicle().fuelLevelLitres };
    });

    await page.evaluate(() => {
      window.__KOMBI_APP__!.setDrivingTestInput({ throttle: 1, steer: 0, brake: 0, handbrake: false });
    });
    await page.waitForFunction(
      ([bx, bz]) => {
        const s = window.__KOMBI_APP__?.getDrivingSession();
        return Boolean(s && Math.hypot(s.physics.x - bx, s.physics.z - bz) > 25);
      },
      [before.x, before.z] as [number, number],
      { timeout: 20_000 }
    );

    // 3. Switch to Right-Hand Drive Cockpit Camera with active steering turn to inspect animated 3D steering wheel!
    await page.evaluate(() => {
      window.__KOMBI_APP__!.setDrivingCamera('cockpit');
      window.__KOMBI_APP__!.setDrivingTestInput({ throttle: 0.4, steer: 0.65, brake: 0, handbrake: false });
    });
    await page.waitForTimeout(350);
    await page.screenshot({ path: `${SHOT_DIR}/02_cockpit_steering_wheel.png` });
    await page.evaluate(() => {
      window.__KOMBI_APP__!.setDrivingTestInput(null);
      window.__KOMBI_APP__!.setDrivingCamera('chase');
    });

    const after = await page.evaluate(() => {
      const s = window.__KOMBI_APP__!.getDrivingSession()!;
      return {
        x: s.physics.x,
        z: s.physics.z,
        fuel: s.getVehicle().fuelLevelLitres,
        roadName: s.physics.roadName,
        navReachable: s.navRoute.reachable,
      };
    });
    expect(Math.hypot(after.x - before.x, after.z - before.z)).toBeGreaterThan(20);
    expect(after.fuel).toBeLessThan(before.fuel);
    expect(after.navReachable).toBe(true);

    // 4. Multi-District Visual QA across 5 distinct real Greater Harare districts!
    const districtShots: { id: 'mbare' | 'southerton' | 'borrowdale' | 'highfield' | 'chitungwiza'; file: string }[] = [
      { id: 'mbare', file: '03_district_mbare_market.png' },
      { id: 'southerton', file: '04_district_southerton_industrial.png' },
      { id: 'borrowdale', file: '05_district_borrowdale_suburbs.png' },
      { id: 'highfield', file: '06_district_highfield_residential.png' },
      { id: 'chitungwiza', file: '07_district_chitungwiza_highway.png' },
    ];
    for (const d of districtShots) {
      await page.evaluate((did) => window.__KOMBI_APP__!.jumpToDrivingDistrict(did), d.id);
      await page.waitForTimeout(650);
      await page.screenshot({ path: `${SHOT_DIR}/${d.file}` });
    }

    // 5. Open Interactive Driving Missions & 16-District Explorer Drawer
    await page.getByTestId('btn-drv-missions').click();
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${SHOT_DIR}/08_missions_and_16_district_drawer.png` });
    await page.getByTestId('btn-drv-missions').click();

    // 6. Nighttime Driving with Active Kombi Headlights back in Harare CBD
    await page.evaluate(async () => {
      await window.__KOMBI_APP__!.jumpToDrivingDistrict('cbd');
      window.__KOMBI_APP__!.setTimeMinutes(21 * 60 + 30);
      const s = window.__KOMBI_APP__!.getDrivingSession()!;
      s.physics.headlightsOn = true;
    });
    await page.waitForTimeout(550);
    await page.screenshot({ path: `${SHOT_DIR}/09_harare_night_headlights.png` });

    // 7. Mobile Viewport (390x844) Touch Controls in Daytime Real Harare
    await page.evaluate(() => {
      window.__KOMBI_APP__!.setTimeMinutes(9 * 60 + 30);
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(400);
    await expect(page.getByTestId('driving-touch-controls')).toBeVisible();
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(mobileOverflow).toBeLessThanOrEqual(2);
    await page.screenshot({ path: `${SHOT_DIR}/10_mobile_driving_touch_controls.png` });

    // 8. Return cleanly to Management Mode & verify odometer + 6 scouted districts persisted!
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByTestId('btn-exit-driving').click();
    await page.waitForFunction(() => !window.__KOMBI_APP__?.isDrivingMode(), {
      timeout: 10_000,
    });
    await page.waitForTimeout(350);
    await page.screenshot({ path: `${SHOT_DIR}/11_management_mode_return.png` });

    const postMgmt = await page.evaluate(() => {
      const snap = window.__KOMBI_APP__!.engine.getSnapshot();
      return {
        drivenKm: snap.drivingStats.totalPlayerDrivenKm,
        discoveredCount: snap.drivingStats.discoveredDistrictIds.length,
        playerDrivenId: snap.playerDrivenVehicleId,
      };
    });
    expect(postMgmt.drivenKm).toBeGreaterThan(0.02);
    expect(postMgmt.discoveredCount).toBeGreaterThanOrEqual(6);
    expect(postMgmt.playerDrivenId).toBeNull();
    expect(errors).toEqual([]);
  });
});
