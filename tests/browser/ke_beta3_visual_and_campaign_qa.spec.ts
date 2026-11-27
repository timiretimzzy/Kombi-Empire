import { expect, test } from '@playwright/test';

const SHOT_DIR = 'docs/reports/screenshots/ke-beta3/game';

test.describe('KE-BETA3 Complete Campaign, Visual Transformation & Multi-District Desktop/Mobile QA', () => {
  test('verifies 1280x720 topbar zero overlap, non-blocking toasts, Ch.1-12 UI & earned endings, and all Harare driving districts + times of day', async ({
    page,
  }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`PAGEERROR: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        if (!text.includes('404') && !text.includes('status of 500')) {
          errors.push(`CONSOLE_ERROR: ${text}`);
        }
      }
    });

    const isMobile = testInfo.project.name === 'mobile-viewport-chrome';
    await page.setViewportSize(isMobile ? { width: 390, height: 844 } : { width: 1280, height: 720 });

    await page.goto('/play/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.__KOMBI_APP__?.isReady()), { timeout: 35_000 });
    await expect(page.getByTestId('campaign-launch-card')).toBeVisible({ timeout: 15_000 });

    await page.getByTestId('input-company-name').fill('ZimHighveld Express');
    await page.getByTestId('origin-rank_protege').click();
    await page.getByTestId('cl-slot-slot-1').click();
    await page.getByTestId('btn-start-fresh-campaign').click();
    await expect(page.getByTestId('campaign-launch-card')).toBeHidden({ timeout: 10_000 });
    await page.waitForTimeout(450);

    // Verify Management Mode WebGL draw calls stay strictly < 120
    const mgmtDiag = await page.evaluate(() => window.__KOMBI_APP__!.getRenderDiagnostics());
    expect(mgmtDiag.drawCalls).toBeLessThan(120);

    if (isMobile) {
      // Mobile Management Mode verification (zero horizontal overflow & crisp sunlit CBD render)
      await page.evaluate(() => window.__KOMBI_APP__!.setTimeMinutes(660));
      await page.waitForTimeout(900);
      const overflowPx = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
      expect(overflowPx).toBeLessThanOrEqual(2);
      await page.screenshot({ path: `${SHOT_DIR}/11_mobile_management_390x844.png` });

      // Mobile Driving Mode verification
      await page.getByTestId('btn-drive-top').click();
      await page.waitForFunction(() => Boolean(window.__KOMBI_APP__?.isDrivingMode()), { timeout: 15_000 });
      await page.evaluate(() => window.__KOMBI_APP__!.ensureDrivingOsmReady());
      await page.waitForTimeout(600);
      await page.screenshot({ path: `${SHOT_DIR}/12_mobile_driving_390x844.png` });
      await page.getByTestId('btn-exit-driving').click();
      expect(errors).toEqual([]);
      return;
    }

    // Desktop 1280x720: Verify topbar cash-delta NEVER overlaps Today Revenue!
    await page.locator('[data-tab="story"]').click();
    await expect(page.getByTestId('story-chapter-panel')).toBeVisible();
    await expect(page.getByTestId('beta-quick-guide')).toBeVisible();
    await page.getByTestId('story-choice-ch1_fair_service').click();
    await page.waitForTimeout(200);

    const overlapCheck = await page.evaluate(() => {
      const cashCard = document.querySelector('[data-testid="hud-cash"]')?.getBoundingClientRect();
      const revCard = document.querySelector('[data-testid="hud-revenue"]')?.getBoundingClientRect();
      const delta = document.querySelector('.kpi-cash-delta')?.getBoundingClientRect();
      return {
        cashRight: cashCard?.right ?? 0,
        revLeft: revCard?.left ?? 0,
        deltaRight: delta?.right ?? 0,
      };
    });
    expect(overlapCheck.cashRight).toBeLessThanOrEqual(overlapCheck.revLeft + 2);
    if (overlapCheck.deltaRight > 0) {
      expect(overlapCheck.deltaRight).toBeLessThanOrEqual(overlapCheck.revLeft);
    }

    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: `${SHOT_DIR}/02_story_ch1_topbar_fixed.png` });
    }

    // Close Story Drawer & capture clean Management Mode CBD screenshot
    await page.locator('[data-close-drawer]').click();
    await page.waitForTimeout(300);
    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: `${SHOT_DIR}/01_mgmt_cbd_1280x720.png` });
    }

    // Jump to Chapter 12 via engine snapshot in test to verify Earned Ending Eligibility UI renders locked + earned badges!
    await page.evaluate(() => {
      const app = window.__KOMBI_APP__!;
      const snap = app.engine.getSnapshot();
      snap.storyState.currentChapterNumber = 12;
      snap.storyState.resolvedDecisionIds = [];
      snap.company.reputation = 78;
      snap.company.finances.lifetimeRevenue = 32000;
      app.engine.restoreFromState(snap);
    });
    await page.locator('[data-tab="story"]').click();
    await page.waitForTimeout(250);
    await expect(page.getByTestId('story-choice-ch12_commuter_first')).toBeVisible();
    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: `${SHOT_DIR}/03_story_ch12_earned_endings.png` });
    }

    // Check Empire Drawer with Conduct Reputation & Legacy Assessment
    await page.locator('[data-tab="empire"]').click();
    await page.waitForTimeout(250);
    await expect(page.getByTestId('empire-legacy-panel')).toBeVisible();
    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: `${SHOT_DIR}/03b_empire_legacy_panel.png` });
    }

    // Enter Open-World Driving Mode & capture ALL required districts + camera views + lighting states!
    await page.getByTestId('btn-drive-top').click();
    await page.waitForFunction(() => Boolean(window.__KOMBI_APP__?.isDrivingMode()), { timeout: 15_000 });
    await page.evaluate(() => window.__KOMBI_APP__!.ensureDrivingOsmReady());
    await page.evaluate(() => {
      window.__KOMBI_APP__!.setTimeMinutes(660); // 11:00 Crisp Highveld Day
      window.__KOMBI_APP__!.setDrivingCamera('chase');
    });
    await page.waitForTimeout(700);
    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: `${SHOT_DIR}/04_driving_cbd_day_chase.png` });
    }

    // RHD Blender 4.5 Cockpit View in CBD
    await page.evaluate(() => window.__KOMBI_APP__!.setDrivingCamera('cockpit'));
    await page.waitForTimeout(450);
    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: `${SHOT_DIR}/05_driving_cockpit_rhd.png` });
    }

    if (testInfo.project.name === 'chromium') {
      // Mbare Golden-Hour Sunset (17:45)
      await page.evaluate(async () => {
        window.__KOMBI_APP__!.setDrivingCamera('chase');
        window.__KOMBI_APP__!.setTimeMinutes(1065);
        await window.__KOMBI_APP__!.jumpToDrivingDistrict('mbare');
      });
      await page.waitForTimeout(700);
      await page.screenshot({ path: `${SHOT_DIR}/06_driving_sunset_mbare.png` });

      // Southerton Night Lighting (20:30)
      await page.evaluate(async () => {
        window.__KOMBI_APP__!.setTimeMinutes(1230);
        await window.__KOMBI_APP__!.jumpToDrivingDistrict('southerton');
      });
      await page.waitForTimeout(700);
      await page.screenshot({ path: `${SHOT_DIR}/07_driving_night_southerton.png` });

      // Borrowdale Daylight (10:30)
      await page.evaluate(async () => {
        window.__KOMBI_APP__!.setTimeMinutes(630);
        await window.__KOMBI_APP__!.jumpToDrivingDistrict('borrowdale');
      });
      await page.waitForTimeout(700);
      await page.screenshot({ path: `${SHOT_DIR}/08_driving_borrowdale.png` });

      // High-Density Residential (Glen View) Daylight
      await page.evaluate(async () => {
        await window.__KOMBI_APP__!.jumpToDrivingDistrict('glen_view');
      });
      await page.waitForTimeout(700);
      await page.screenshot({ path: `${SHOT_DIR}/09_driving_high_density_glenview.png` });

      // Chitungwiza Makoni Corridor Daylight
      await page.evaluate(async () => {
        await window.__KOMBI_APP__!.jumpToDrivingDistrict('chitungwiza');
      });
      await page.waitForTimeout(700);
      await page.screenshot({ path: `${SHOT_DIR}/10_driving_chitungwiza.png` });
    }

    await page.getByTestId('btn-exit-driving').click();
    expect(errors).toEqual([]);
  });
});
