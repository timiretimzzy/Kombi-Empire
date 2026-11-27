import { expect, test } from '@playwright/test';

const SHOT_DIR = 'docs/reports/screenshots/ke-beta2/game';

test.describe('KE-BETA2 Playable Campaign UX, Persistent Consequences, Unified Progression & Save Continuity QA', () => {
  test('verifies Act I choices, mid-chapter character events, cast perks, chronicle consequences, unified empire legacy, story-unlocked driving contracts & reload persistence', async ({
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

    await page.setViewportSize(
      testInfo.project.name === 'mobile-viewport-chrome'
        ? { width: 390, height: 844 }
        : { width: 1280, height: 720 }
    );

    // 1. Genuine Fresh-Device Launch
    await page.goto('/play/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.__KOMBI_APP__?.isReady()), { timeout: 35_000 });
    await expect(page.getByTestId('campaign-launch-card')).toBeVisible({ timeout: 15_000 });
    await page.getByTestId('input-company-name').fill('Harare Horizons');
    await page.getByTestId('origin-rank_protege').click();
    await page.getByTestId('cl-slot-slot-1').click();
    await page.getByTestId('btn-start-fresh-campaign').click();
    await expect(page.getByTestId('campaign-launch-card')).toBeHidden({ timeout: 10_000 });
    await page.waitForTimeout(300);

    // 2. Open Story Drawer -> Verify 3 nuanced Ch.1 choices with explicit consequence summaries
    await page.locator('[data-tab="story"]').click();
    await expect(page.getByTestId('story-chapter-panel')).toBeVisible();
    await expect(page.getByTestId('story-choice-ch1_fair_service')).toBeVisible();
    await expect(page.getByTestId('story-choice-ch1_sacco_split')).toBeVisible();
    await expect(page.getByTestId('story-choice-ch1_hustle_margin')).toBeVisible();
    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: `${SHOT_DIR}/01_ch1_three_choices_and_consequences.png` });
    }

    // 3. Make Ch.1 Primary Decision -> Verify Mid-Chapter Character Event appears immediately!
    await page.getByTestId('story-choice-ch1_fair_service').click();
    await expect(page.getByTestId('story-secondary-decision-card')).toBeVisible();
    await expect(page.getByTestId('story-choice-ch1_pledge_clinic')).toBeVisible();
    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: `${SHOT_DIR}/02_mid_chapter_character_event.png` });
    }

    // 4. Resolve Mid-Chapter Event -> Check Cast (8) relationships & Trusted Ally perks
    await page.getByTestId('story-choice-ch1_pledge_clinic').click();
    await page.getByTestId('story-subtab-cast').click();
    await expect(page.getByTestId('story-cast-panel')).toBeVisible();
    await expect(page.getByTestId('story-char-mai_rudo')).toContainText('ALLY PERK ACTIVE');
    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: `${SHOT_DIR}/03_cast_relationships_and_perks.png` });
    }

    // 5. Open Chronicle -> Verify Active Persistent Consequences & 12-Chapter Arc
    await page.getByTestId('story-subtab-chronicle').click();
    await expect(page.getByTestId('active-consequences-list')).toContainText('Honored Tee');
    await expect(page.getByTestId('active-consequences-list')).toContainText('05:30 Clinic Commuter Pledge');
    await expect(page.getByTestId('campaign-arc-roadmap')).toContainText('12. The Legacy of Harare');
    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: `${SHOT_DIR}/04_chronicle_active_consequences.png` });
    }

    // 6. Open Empire Drawer -> Verify Unified Progression Overview, 6-Dim Legacy & Endless Challenges
    await page.locator('[data-tab="empire"]').click();
    await expect(page.getByTestId('empire-unified-overview')).toBeVisible();
    await expect(page.getByTestId('empire-legacy-panel')).toBeVisible();
    await expect(page.getByTestId('empire-post-campaign-challenges')).toBeVisible();
    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: `${SHOT_DIR}/05_unified_empire_and_legacy.png` });
    }

    // 7. Enter Driving Mode -> Verify Story-Unlocked Tariro Clinic Express Contract is live!
    await page.getByTestId('btn-drive-top').click();
    await page.waitForFunction(() => Boolean(window.__KOMBI_APP__?.isDrivingMode()), {
      timeout: 15_000,
    });
    await page.evaluate(() => window.__KOMBI_APP__!.ensureDrivingOsmReady());
    await page.waitForTimeout(350);
    await page.getByTestId('btn-drv-missions').click();
    await expect(page.locator('[data-mission-id="drv_story_tariro_clinic"]')).toBeVisible();
    await page.locator('[data-mission-id="drv_story_tariro_clinic"]').click();
    await page.waitForTimeout(250);
    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: `${SHOT_DIR}/06_story_unlocked_driving_contract.png` });
    }
    await page.getByTestId('btn-exit-driving').click();

    // 8. Save & Reload -> Verify choices, flags, consequences & duplicate-submission guard persist cleanly
    await page.getByTestId('btn-save').click();
    await page.waitForTimeout(350);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.__KOMBI_APP__?.isReady()), { timeout: 35_000 });

    const persisted = await page.evaluate(() => {
      const app = window.__KOMBI_APP__!;
      const snap = app.engine.getSnapshot();
      const dup = app.engine.makeStoryDecision('dec_ch1_opening_stance', 'ch1_fair_service');
      return {
        flags: snap.storyState.flags,
        activeTagCount: snap.campaignConsequences.activeTags.length,
        unlockedContracts: snap.campaignConsequences.unlockedStoryContractIds,
        dupAllowed: dup.ok,
        companyName: snap.company.name,
      };
    });

    expect(persisted.companyName).toBe('Harare Horizons');
    expect(persisted.flags).toContain('ch1_brand_fair');
    expect(persisted.flags).toContain('ch1_tariro_clinic_pledge');
    expect(persisted.activeTagCount).toBeGreaterThanOrEqual(2);
    expect(persisted.unlockedContracts).toContain('drv_story_tariro_clinic');
    expect(persisted.dupAllowed).toBe(false);
    expect(errors).toEqual([]);
  });
});
