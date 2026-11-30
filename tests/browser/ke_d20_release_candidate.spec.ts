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

test.describe('KE-D20 Full Release Candidate Gameplay QA (KE-D16 Build, KE-D17 Daily Ops, KE-D18 HCOA, KE-D19 Playstyles, Save V10)', () => {
  test('plays through HCOA politics, Daily Operating Challenges, Playstyle Mastery, Bulk Fuel Bowser build & Save V10 reload', async ({
    page,
  }, testInfo) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/play/');
    await waitForSceneReady(page);
    await page.evaluate(async () => {
      localStorage.clear();
      const dbs = await indexedDB.databases?.();
      if (dbs) {
        for (const db of dbs) {
          if (db.name) indexedDB.deleteDatabase(db.name);
        }
      }
    });
    await page.reload();
    await waitForSceneReady(page);

    const isDesktopChrome = testInfo.project.name === 'chromium';

    // 1. KE-D18: Open Market -> HCOA Association, join member & broker Fare Truce
    await page.getByTestId('nav-market').click();
    await page.getByTestId('mkt-subtab-association').click();
    await expect(page.getByTestId('hcoa-summary-card')).toBeVisible();
    await page.getByTestId('btn-assoc-join_member').click();
    await expect(page.getByTestId('hcoa-summary-card')).toContainText('HCOA Registered Member');
    await page.getByTestId('btn-assoc-negotiate_fare_truce').click();

    if (isDesktopChrome) {
      await page.screenshot({
        path: 'docs/reports/screenshots/ke-d20/01_hcoa_association_politics.png',
      });
    }

    // 2. KE-D16: Open Build drawer -> verify Fuel Bowser, Wash Bay, Crew Lounge & Empire Bonuses strip
    await page.getByTestId('nav-build').click();
    await expect(page.getByTestId('empire-build-bonuses')).toBeVisible();
    await expect(page.getByTestId('build-card-fuel_bowser')).toBeVisible();
    await expect(page.getByTestId('build-card-wash_bay')).toBeVisible();
    await expect(page.getByTestId('build-card-crew_lounge')).toBeVisible();

    // Place Fuel Bowser in 3D world
    await page.evaluate(() => {
      const app = window.__KOMBI_APP__!;
      app.enterBuildMode('fuel_bowser');
      app.confirmBuildAt(9, 10, 0);
    });

    // 3. KE-D17 + KE-D19: Open Empire drawer -> verify Daily Challenges & 5 Playstyle Mastery Badges
    await page.getByTestId('nav-empire').click();
    await expect(page.getByTestId('empire-daily-challenges')).toBeVisible();
    await expect(page.getByTestId('empire-playstyle-badges')).toBeVisible();

    if (isDesktopChrome) {
      await page.screenshot({
        path: 'docs/reports/screenshots/ke-d20/02_empire_daily_challenges_and_playstyles.png',
      });
    }

    // 4. Save V10 -> Reload -> Verify HCOA Membership, Fuel Bowser & 0 drift persisted
    await page.evaluate(async () => {
      await window.__KOMBI_APP__!.saveNow();
    });
    await page.reload();
    await waitForSceneReady(page);

    const rcCheck = await page.evaluate(() => {
      const app = window.__KOMBI_APP__!;
      const snap = app.engine.getSnapshot();
      return {
        assocTier: snap.association.tier,
        hasBowser: snap.placedStructures.some((s) => s.structureId === 'fuel_bowser'),
        dailyChallengesCount: snap.dailyOps.challenges.length,
        conservationDiff: app.engine.verifyPassengerConservation().diff,
        ledgerDiff: app.engine.verifyLedgerReconciliation().diff,
        steadyDrawCalls: window.__KOMBI_PERF__?.steadyDrawCalls ?? 999,
      };
    });

    expect(rcCheck.assocTier).toBe('member');
    expect(rcCheck.hasBowser).toBe(true);
    expect(rcCheck.dailyChallengesCount).toBe(2);
    expect(rcCheck.conservationDiff).toBe(0);
    expect(rcCheck.ledgerDiff).toBe(0);
    expect(rcCheck.steadyDrawCalls).toBeLessThan(120);
    expect(errors).toEqual([]);
  });
});
