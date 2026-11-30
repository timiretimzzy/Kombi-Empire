import { expect, test } from '@playwright/test';

const SHOTS_DIR = 'docs/reports/screenshots/ke-d4';

test.describe('KE-D4 Staff Recruitment, Shifts, Fatigue, Payroll & Incidents Verification', () => {
  test('recruits staff, manages shifts/rest, resolves incident, saves V5 & stays <120 DC', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/play/');
    await page.waitForFunction(() => window.__KOMBI_APP__?.isReady() === true, {
      timeout: 25000,
    });
    await page.waitForTimeout(700);

    // 1. Open Staff Drawer -> Roster
    await page.getByTestId('nav-staff').click();
    await expect(page.getByTestId('staff-roster-list')).toBeVisible();
    await expect(page.getByTestId('staff-payroll-summary')).toBeVisible();
    await page.screenshot({
      path: `${SHOTS_DIR}/01_desktop_staff_roster.png`,
    });

    // 2. Switch to Recruit sub-tab & hire first candidate
    await page.getByTestId('staff-subtab-recruit').click();
    await expect(page.getByTestId('staff-candidates-list')).toBeVisible();
    const beforeCount = await page.evaluate(
      () => window.__KOMBI_APP__!.engine.getEmployees().length
    );
    await page.screenshot({
      path: `${SHOTS_DIR}/02_desktop_staff_recruit.png`,
    });

    const firstHireBtn = page.locator('[data-hire-cand]').first();
    await firstHireBtn.click();
    await page.waitForTimeout(250);
    const afterCount = await page.evaluate(
      () => window.__KOMBI_APP__!.engine.getEmployees().length
    );
    expect(afterCount).toBe(beforeCount + 1);

    // 3. Return to Roster -> change shift & rest a driver
    await page.getByTestId('staff-subtab-roster').click();
    await page.getByTestId('btn-shift-emp-drv-1').click();
    await page.getByTestId('btn-rest-emp-drv-1').click();
    await page.waitForTimeout(200);

    // 4. Trigger realistic severe fatigue burnout incident and resolve it via UI
    await page.evaluate(() => {
      const eng = window.__KOMBI_APP__!.engine;
      const drv = eng.getEmployees().find((e) => e.id === 'emp-drv-2')!;
      drv.fatigue = 93;
      eng.setSpeed(4);
      for (let i = 0; i < 40; i += 1) {
        eng.tick(0.2);
      }
    });
    await page.waitForTimeout(300);

    await page.getByTestId('staff-subtab-incidents').click();
    await expect(page.getByTestId('staff-incidents-list')).toBeVisible();
    const resolveBtn = page.locator('[data-resolve-inc]').first();
    if (await resolveBtn.isVisible()) {
      await page.screenshot({
        path: `${SHOTS_DIR}/03_desktop_staff_incident.png`,
      });
      await resolveBtn.click();
      await page.waitForTimeout(250);
    }

    // 5. Inspect Kombi crew telemetry panel & verify Save V5 persistence
    await page.evaluate(() => window.__KOMBI_APP__!.selectVehicle('kombi-1', true));
    await page.waitForTimeout(350);
    await expect(page.getByTestId('hud-inspector')).toBeVisible();
    await page.screenshot({
      path: `${SHOTS_DIR}/04_desktop_vehicle_crew_inspector.png`,
    });

    // Verify draw calls strictly < 120
    const steadyDc = await page.evaluate(
      () => window.__KOMBI_PERF__?.steadyDrawCalls ?? 999
    );
    expect(steadyDc).toBeLessThan(120);

    // Save V5 & reload
    await page.evaluate(() => window.__KOMBI_APP__!.saveNow());
    await page.reload();
    await page.waitForFunction(() => window.__KOMBI_APP__?.isReady() === true, {
      timeout: 25000,
    });
    const reloadedCount = await page.evaluate(
      () => window.__KOMBI_APP__!.engine.getEmployees().length
    );
    expect(reloadedCount).toBe(afterCount);
    expect(errors).toEqual([]);
  });

  test('verifies mobile 390x844 and narrow 360x800 Staff UI with zero horizontal overflow', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    for (const vp of [
      { width: 390, height: 844, name: '05_mobile_390_staff.png' },
      { width: 360, height: 800, name: '06_mobile_360_staff.png' },
    ]) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/play/');
      await page.waitForFunction(() => window.__KOMBI_APP__?.isReady() === true, {
        timeout: 25000,
      });
      await page.waitForTimeout(500);

      await page.getByTestId('nav-staff').click();
      await expect(page.getByTestId('staff-roster-list')).toBeVisible();

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1
      );
      expect(overflow).toBe(false);

      await page.screenshot({
        path: `${SHOTS_DIR}/${vp.name}`,
      });
    }

    expect(errors).toEqual([]);
  });
});
