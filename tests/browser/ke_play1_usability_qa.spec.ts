import { expect, test } from '@playwright/test';

const SHOT_DIR = 'docs/reports/screenshots/ke-play1';

test.describe('KE-PLAY1 Gameplay Usability, Navigation, Controls & World Consistency QA', () => {
  test('guides a fresh player through passenger pickup, turn-by-turn GPS, Heading-Up minimap, validated drop-off, Controls/Assist drawer, and mobile layout', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    const errors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    page.on('pageerror', (e) => errors.push(e.message));

    await page.setViewportSize({ width: 1366, height: 820 });
    await page.goto('/play/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(
      () =>
        Boolean(window.__KOMBI_APP__?.isReady()) &&
        (window.__KOMBI_PERF__?.frameCount ?? 0) >= 8,
      { timeout: 35_000 }
    );

    // 1. Start a genuine fresh campaign -> verify Management Mode Next Objective bar & clean copy
    const startFreshBtn = page.getByTestId('btn-start-fresh-campaign');
    if (await startFreshBtn.isVisible()) {
      await startFreshBtn.click();
      await page.waitForTimeout(450);
    }
    await expect(page.getByTestId('hud-onboarding-bar')).toBeVisible();
    await page.screenshot({ path: `${SHOT_DIR}/after_01_management_onboarding.png`, animations: 'disabled' });

    // Verify Fleet drawer has ZERO engine jargon ("Local 3D", "Off-Screen")
    await page.getByTestId('nav-fleet').click();
    await page.waitForTimeout(200);
    const fleetText = await page.locator('#hud-drawer').innerText();
    expect(fleetText).not.toContain('Local 3D');
    expect(fleetText).not.toContain('Off-Screen');
    await page.locator('.close-btn').first().click();

    // 2. Enter Driving Mode & hydrate real Harare OSM sectors
    await page.getByTestId('btn-drive-top').click();
    await page.waitForFunction(() => Boolean(window.__KOMBI_APP__?.isDrivingMode()), {
      timeout: 15_000,
    });
    const osm = await page.evaluate(() => window.__KOMBI_APP__!.ensureDrivingOsmReady());
    expect(osm.osmHydrated).toBe(true);
    await page.waitForTimeout(550);

    // Verify clean 3-tier Driving HUD: Turn-by-turn headline, Heading-Up minimap, ZERO raw OSM/dev tags!
    const drivingHudText = await page.locator('#driving-hud').innerText();
    expect(drivingHudText).not.toContain('REAL HARARE OSM');
    expect(drivingHudText).not.toContain('TERTIARY');
    expect(drivingHudText).not.toContain('Route Recon');
    await expect(page.getByTestId('drv-turn-headline')).toBeVisible();
    await expect(page.getByTestId('btn-minimap-mode')).toHaveText('HDG UP');
    await page.screenshot({ path: `${SHOT_DIR}/after_02_driving_initial.png`, animations: 'disabled' });

    // 3. Open Controls & Driving Assist drawer, verify settings & toggle cleanly
    await page.getByTestId('btn-drv-controls').click();
    await expect(page.getByTestId('drv-controls-drawer')).toBeVisible();
    await page.screenshot({ path: `${SHOT_DIR}/after_03_controls_and_assist.png`, animations: 'disabled' });
    await page.getByTestId('btn-assist-standard').click();
    await page.getByTestId('btn-assist-assisted').click();
    await page.getByTestId('btn-drv-controls').click();
    await expect(page.getByTestId('drv-controls-drawer')).toBeHidden();

    // 4. Drive forward to inspect stable road markings in Chase & Cockpit views
    await page.evaluate(() => {
      window.__KOMBI_APP__!.setDrivingTestInput({ throttle: 0.9, steer: 0, brake: 0, handbrake: false });
    });
    await page.waitForTimeout(1400);
    await page.evaluate(() => window.__KOMBI_APP__!.setDrivingTestInput(null));
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SHOT_DIR}/after_04_driving_road_chase.png`, animations: 'disabled' });

    await page.evaluate(() => window.__KOMBI_APP__!.setDrivingCamera('cockpit'));
    await page.waitForTimeout(350);
    await page.screenshot({ path: `${SHOT_DIR}/after_05_driving_cockpit.png`, animations: 'disabled' });
    await page.evaluate(() => window.__KOMBI_APP__!.setDrivingCamera('chase'));

    // 5. Complete a validated passenger delivery at Mbare Musika Terminus & verify cash + onboarding!
    const deliveryResult = await page.evaluate(() => {
      const app = window.__KOMBI_APP__!;
      const session = app.getDrivingSession()!;
      const veh = session.getVehicle();
      const cashBefore = app.engine.getSnapshot().company.finances.cash;

      // Ensure passengers are onboard with explicit destination
      if (veh.passengersOnBoard === 0) {
        const cbd = session.getNavigationTarget();
        session.physics.x = cbd.x;
        session.physics.z = cbd.z;
        session.physics.speedKmh = 0;
        session.executeNearbyInteraction();
      }
      const trip = session.activePassengerTrip;
      const destTarget = session.getNavigationTarget();

      // Arrive at actual destination stop & drop off
      session.physics.x = destTarget.x;
      session.physics.z = destTarget.z;
      session.physics.vx = 0;
      session.physics.vz = 0;
      session.physics.speedMs = 0;
      session.physics.speedKmh = 0;
      const dropPrompt = session.getNearbyPrompt();
      const dropRes = session.executeNearbyInteraction();
      const cashAfter = app.engine.getSnapshot().company.finances.cash;
      return {
        hadTrip: Boolean(trip),
        tripDestName: trip?.destinationName ?? null,
        dropPromptKind: dropPrompt?.kind ?? null,
        dropOk: dropRes.ok,
        cashBefore,
        cashAfter,
        deliveredStepDone: app.engine
          .getSnapshot()
          .onboardingGuide.completedSteps.includes('deliver_passengers'),
      };
    });
    expect(deliveryResult.hadTrip).toBe(true);
    expect(deliveryResult.dropPromptKind).toBe('alight_passengers');
    expect(deliveryResult.dropOk).toBe(true);
    expect(deliveryResult.cashAfter).toBeGreaterThan(deliveryResult.cashBefore);
    expect(deliveryResult.deliveredStepDone).toBe(true);

    // 6. Mobile Viewport (390x844) visual & overflow check
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(350);
    await expect(page.getByTestId('driving-touch-controls')).toBeVisible();
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(mobileOverflow).toBeLessThanOrEqual(2);
    await page.screenshot({ path: `${SHOT_DIR}/after_06_mobile_driving.png`, animations: 'disabled' });

    // 7. Return to Management Mode -> completes Step 5/5 onboarding cleanly!
    await page.setViewportSize({ width: 1366, height: 820 });
    await page.getByTestId('btn-exit-driving').click();
    await page.waitForFunction(() => !window.__KOMBI_APP__?.isDrivingMode(), {
      timeout: 10_000,
    });
    const finalOnb = await page.evaluate(() => window.__KOMBI_APP__!.engine.getSnapshot().onboardingGuide);
    expect(finalOnb.completedSteps).toContain('return_manage');
    expect(errors).toEqual([]);
  });
});
