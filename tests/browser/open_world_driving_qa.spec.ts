import { expect, test } from '@playwright/test';

test.describe('ADR-013 Open-World Harare Driving & Management Integration Visual QA', () => {
  test('switches seamlessly between Management Mode and Open-World Driving across Desktop & Mobile with real movement, cameras, night lighting & ledger sync', async ({
    page,
  }) => {
    test.setTimeout(90_000);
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
      { timeout: 30_000 }
    );

    // 1. Capture upgraded Management Mode (now with Blender 4.5 sculpted civilian traffic, ZERO box cars!)
    await page.screenshot({
      path: 'docs/reports/screenshots/open-world/game/00_management_blender_traffic.png',
    });

    // 2. Click Drive button in topbar -> enter Open-World Greater Harare Driving Mode!
    await page.getByTestId('btn-drive-top').click();
    await page.waitForFunction(() => Boolean(window.__KOMBI_APP__?.isDrivingMode()), {
      timeout: 15_000,
    });
    await page.waitForTimeout(450);

    // Capture Chase Camera in Harare CBD daylight (Jason Moyo Ave)
    await page.screenshot({
      path: 'docs/reports/screenshots/open-world/game/01_driving_cbd_chase.png',
    });

    // 3. Drive physically along Jason Moyo Ave using real vehicle physics!
    const before = await page.evaluate(() => {
      const s = window.__KOMBI_APP__!.getDrivingSession()!;
      return {
        x: s.physics.x,
        z: s.physics.z,
        fuel: s.getVehicle().fuelLevelLitres,
      };
    });

    await page.evaluate(() => {
      window.__KOMBI_APP__!.setDrivingTestInput({ throttle: 1, steer: 0, brake: 0, handbrake: false });
    });
    await page.waitForFunction(
      ([bx, bz]) => {
        const s = window.__KOMBI_APP__?.getDrivingSession();
        return Boolean(s && Math.hypot(s.physics.x - bx, s.physics.z - bz) > 22);
      },
      [before.x, before.z] as [number, number],
      { timeout: 20_000 }
    );
    await page.evaluate(() => {
      window.__KOMBI_APP__!.setDrivingTestInput({ throttle: 0.7, steer: 0.1, brake: 0, handbrake: false });
    });
    await page.waitForTimeout(350);
    await page.evaluate(() => {
      window.__KOMBI_APP__!.setDrivingTestInput({ throttle: 0.7, steer: -0.1, brake: 0, handbrake: false });
    });
    await page.waitForTimeout(350);
    await page.evaluate(() => {
      window.__KOMBI_APP__!.setDrivingTestInput(null);
    });

    const after = await page.evaluate(() => {
      const s = window.__KOMBI_APP__!.getDrivingSession()!;
      return {
        x: s.physics.x,
        z: s.physics.z,
        speedKmh: s.physics.speedKmh,
        fuel: s.getVehicle().fuelLevelLitres,
        roadName: s.physics.roadName,
        drawCalls: window.__KOMBI_PERF__?.drawCalls ?? 999,
      };
    });
    expect(Math.hypot(after.x - before.x, after.z - before.z)).toBeGreaterThan(12);
    expect(after.speedKmh).toBeGreaterThan(15);
    expect(after.fuel).toBeLessThan(before.fuel);

    // 4. Switch to Cockpit Camera (Zimbabwean RHD cab view) & capture screenshot
    await page.evaluate(() => {
      window.__KOMBI_APP__!.setDrivingCamera('cockpit');
    });
    await page.waitForTimeout(300);
    await page.screenshot({
      path: 'docs/reports/screenshots/open-world/game/02_driving_cockpit.png',
    });

    // 5. Switch to Nighttime Harare driving with active kombi headlights & chase cam
    await page.evaluate(() => {
      window.__KOMBI_APP__!.setDrivingCamera('chase');
      window.__KOMBI_APP__!.setTimeMinutes(21 * 60 + 30);
      const s = window.__KOMBI_APP__!.getDrivingSession()!;
      s.physics.headlightsOn = true;
    });
    await page.waitForTimeout(350);
    await page.screenshot({
      path: 'docs/reports/screenshots/open-world/game/03_driving_night_headlights.png',
    });

    // 6. Test Mobile Viewport (390x844) Driving HUD + Touch Controls (back to daylight)
    await page.evaluate(() => {
      window.__KOMBI_APP__!.setTimeMinutes(9 * 60 + 30);
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(350);
    await expect(page.getByTestId('driving-touch-controls')).toBeVisible();
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(mobileOverflow).toBeLessThanOrEqual(2);
    await page.screenshot({
      path: 'docs/reports/screenshots/open-world/game/04_driving_mobile_touch.png',
    });

    // 7. Return seamlessly to Management Mode & verify driven km persisted to SimulationEngine!
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByTestId('btn-exit-driving').click();
    await page.waitForFunction(() => !window.__KOMBI_APP__?.isDrivingMode(), {
      timeout: 10_000,
    });
    const postMgmt = await page.evaluate(() => {
      const snap = window.__KOMBI_APP__!.engine.getSnapshot();
      return {
        drivenKm: snap.drivingStats.totalPlayerDrivenKm,
        playerDrivenId: snap.playerDrivenVehicleId,
      };
    });
    expect(postMgmt.drivenKm).toBeGreaterThan(0.02);
    expect(postMgmt.playerDrivenId).toBeNull();
    expect(errors).toEqual([]);
  });
});
