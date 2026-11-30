import { expect, test } from '@playwright/test';

const SHOTS_DIR = 'docs/reports/screenshots/ke-d7';

test.describe('KE-D7 Progression, Entrepreneurial Tiers & Milestones Verification', () => {
  test('displays Empire progression, unlocks milestone reward live, persists V8 & stays <120 DC', async ({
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
    await page.waitForTimeout(550);

    // Acquire Warren Park corridor so Corridor Expansion milestone completes live!
    await page.evaluate(() => {
      window.__KOMBI_APP__!.acquireRoute('warren-park-cbd');
      window.__KOMBI_APP__!.engine.evaluateEmpireProgression();
    });
    await page.waitForTimeout(250);

    await page.getByTestId('nav-empire').click();
    await expect(page.getByTestId('empire-tier-banner')).toBeVisible();
    await expect(page.getByTestId('empire-milestones-list')).toBeVisible();
    await expect(page.getByTestId('milestone-ms_expand_corridor')).toContainText('Done');
    await page.screenshot({ path: `${SHOTS_DIR}/01_desktop_empire_progression.png` });

    const steadyDc = await page.evaluate(
      () => window.__KOMBI_PERF__?.steadyDrawCalls ?? 999
    );
    expect(steadyDc).toBeLessThan(120);

    // Save V8 & reload
    await page.evaluate(() => window.__KOMBI_APP__!.saveNow());
    await page.reload();
    await page.waitForFunction(() => window.__KOMBI_APP__?.isReady() === true, {
      timeout: 25000,
    });
    const completedAfterReload = await page.evaluate(
      () =>
        window.__KOMBI_APP__!.engine
          .getProgressionState()
          .milestones.find((m) => m.id === 'ms_expand_corridor')?.completed
    );
    expect(completedAfterReload).toBe(true);
    expect(errors).toEqual([]);
  });

  test('verifies mobile 360x800 Empire UI with zero horizontal overflow', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/play/');
    await page.waitForFunction(() => window.__KOMBI_APP__?.isReady() === true, {
      timeout: 25000,
    });
    await page.waitForTimeout(450);

    await page.getByTestId('nav-empire').click();
    await expect(page.getByTestId('empire-tier-banner')).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    expect(overflow).toBe(false);
    await page.screenshot({ path: `${SHOTS_DIR}/02_mobile_360_empire.png` });
    expect(errors).toEqual([]);
  });
});
