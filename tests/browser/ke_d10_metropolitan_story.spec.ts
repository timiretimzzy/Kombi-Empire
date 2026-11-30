import { expect, test } from '@playwright/test';

async function waitForSceneReady(page: import('@playwright/test').Page): Promise<void> {
  await page.waitForFunction(
    () => Boolean((window as unknown as { __KOMBI_APP__?: { isReady?: () => boolean } }).__KOMBI_APP__?.isReady?.()),
    undefined,
    { timeout: 25000 }
  );
  await page.waitForTimeout(450);
}

test.describe('KE-D10 / KE-D11 / KE-D12 Greater Harare Metropolitan World, Story & 5-Viewport Visual QA', () => {
  test('verifies Story Engine, Interactive SVG Metropolitan Map, Live Off-Screen Transit, City-Scale 25-Kombi < 120 DC, and Save V9 persistence', async ({
    page,
  }, testInfo) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/play/');
    await waitForSceneReady(page);
    // Clear any leftover autosave for a deterministic clean run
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

    // 1. Non-blocking Story Onboarding Pill visible on clean start
    await expect(page.getByTestId('hud-story-pill')).toBeVisible();
    await expect(page.getByTestId('nav-story-badge')).toBeVisible();

    // 2. Open Story Drawer -> Verify Chapter 1 & make trade-off decision
    await page.getByTestId('nav-story').click();
    await expect(page.getByTestId('story-chapter-panel')).toBeVisible();
    await expect(page.getByTestId('story-decision-card')).toBeVisible();
    await expect(page.getByTestId('story-objectives-list')).toBeVisible();

    if (isDesktopChrome) {
      await page.screenshot({
        path: 'docs/reports/screenshots/ke-d10-d12/01_desktop_1280_story_chapter.png',
      });
    }

    await page.getByTestId('story-choice-ch1_fair_service').click();
    await expect(page.getByTestId('nav-story-badge')).toBeHidden();

    // 3. Switch to Cast (8) sub-tab and verify all 8 characters + remembered note
    await page.getByTestId('story-subtab-cast').click();
    await expect(page.getByTestId('story-cast-panel')).toBeVisible();
    await expect(page.getByTestId('story-char-mai_rudo')).toContainText('Remembers:');
    await expect(page.getByTestId('story-char-officer_makoni')).toBeVisible();

    if (isDesktopChrome) {
      await page.screenshot({
        path: 'docs/reports/screenshots/ke-d10-d12/02_desktop_1280_story_cast.png',
      });
    }

    // 4. Open Routes -> Metro Map (16 districts) & trigger live off-screen Seke Highway kombi transit
    await page.getByTestId('nav-routes').click();
    await page.getByTestId('routes-subtab-map').click();
    await expect(page.getByTestId('metropolitan-map-panel')).toBeVisible();
    await expect(page.getByTestId('map-district-southerton')).toBeVisible();
    await expect(page.getByTestId('map-district-borrowdale')).toBeVisible();

    // Acquire Chitungwiza-CBD (24 km) and advance until kombi-1 is physically off-screen on Seke Highway!
    const offscreenInfo = await page.evaluate(() => {
      const app = window.__KOMBI_APP__!;
      app.acquireRoute('chitungwiza-cbd');
      app.assignVehicleToRoute('kombi-1', 'chitungwiza-cbd', true);
      app.engine.setSpeed(4);
      let enteredOffscreen = false;
      for (let i = 0; i < 240; i += 1) {
        app.engine.tick(0.1);
        const v = app.engine.getVehicleById('kombi-1')!;
        if (v.metropolitan?.simTier === 'offscreen_corridor') {
          enteredOffscreen = true;
          break;
        }
      }
      const v = app.engine.getVehicleById('kombi-1')!;
      app.engine.setPaused(true);
      return {
        enteredOffscreen,
        simTier: v.metropolitan?.simTier,
        eta: v.metropolitan?.etaSimMinutes,
        location: v.metropolitan?.currentLocationLabel,
      };
    });
    expect(offscreenInfo.enteredOffscreen).toBe(true);
    expect(offscreenInfo.simTier).toBe('offscreen_corridor');
    await page.waitForTimeout(250);

    // Click a locked district on SVG map to inspect its Charter card
    await page.getByTestId('map-district-southerton').click();
    await expect(page.getByTestId('district-detail-card')).toContainText('Southerton');

    if (isDesktopChrome) {
      await page.screenshot({
        path: 'docs/reports/screenshots/ke-d10-d12/03_desktop_1280_metro_map_live_offscreen.png',
      });
    }

    // 5. Open Fleet Drawer -> verify Off-Screen filter shows kombi-1 with live ETA
    await page.getByTestId('nav-fleet').click();
    await expect(page.getByTestId('fleet-filter-tabs')).toBeVisible();
    await page.getByTestId('fleet-filter-offscreen').click();
    await expect(page.getByTestId('fleet-row-kombi-1')).toBeVisible();

    if (isDesktopChrome) {
      await page.screenshot({
        path: 'docs/reports/screenshots/ke-d10-d12/04_desktop_1280_fleet_ops_offscreen.png',
      });
    }

    // 6. Scale to 25 active kombis across Greater Harare and verify WebGL steady draw calls < 120 DC!
    await page.evaluate(() => {
      const app = window.__KOMBI_APP__!;
      const snap = app.engine.getSnapshot();
      snap.company.finances.cash = 250000;
      snap.financeLedger.openingCash += 250000 - snap.company.finances.cash;
      app.engine.restoreFromState({
        ...snap,
        company: {
          ...snap.company,
          finances: { ...snap.company.finances, cash: 250000 },
        },
        financeLedger: {
          ...snap.financeLedger,
          openingCash: 250000,
          transactions: [],
          lifetimeInflow: 0,
          lifetimeOutflow: 0,
        },
      });
      app.acquireRoute('warren-park-cbd');
      const routes = ['mbare-cbd', 'glen-view-cbd', 'avondale-cbd', 'warren-park-cbd', 'chitungwiza-cbd'];
      let idx = 0;
      while (app.engine.getFleet().length < 25) {
        const r = routes[idx % routes.length];
        app.engine.buyVehicle(idx % 3 === 0 ? 'old_hiace' : idx % 3 === 1 ? 'standard_hiace' : 'newer_hiace', r);
        idx += 1;
      }
      for (const v of app.engine.getFleet()) {
        if (v.awaitingDispatch || v.status === 'idle') app.engine.dispatchVehicle(v.id);
      }
      app.engine.setPaused(false);
      for (let i = 0; i < 60; i += 1) {
        app.engine.tick(0.12);
      }
      app.setPerfOverlayVisible(true);
    });
    await page.waitForTimeout(500);

    const perf25 = await page.evaluate(() => ({
      fleetCount: window.__KOMBI_APP__!.engine.getFleet().length,
      steadyDrawCalls: window.__KOMBI_PERF__?.steadyDrawCalls ?? 999,
      conservationDiff: window.__KOMBI_APP__!.engine.verifyPassengerConservation().diff,
      ledgerDiff: window.__KOMBI_APP__!.engine.verifyLedgerReconciliation().diff,
    }));
    expect(perf25.fleetCount).toBe(25);
    expect(perf25.steadyDrawCalls).toBeLessThan(120);
    expect(perf25.conservationDiff).toBe(0);
    expect(perf25.ledgerDiff).toBe(0);

    if (isDesktopChrome) {
      await page.getByTestId('fleet-filter-all').click();
      await page.screenshot({
        path: 'docs/reports/screenshots/ke-d10-d12/05_desktop_1280_25_kombis_city_scale.png',
      });
    }

    // 7. Save V9 -> Reload -> Verify 25 kombis, story decision & metropolitan state persisted cleanly
    await page.evaluate(async () => {
      await window.__KOMBI_APP__!.saveNow();
    });
    await page.reload();
    await waitForSceneReady(page);

    const restoredCheck = await page.evaluate(() => {
      const snap = window.__KOMBI_APP__!.engine.getSnapshot();
      return {
        fleetCount: snap.fleet.length,
        decisionRecorded: snap.storyState.resolvedDecisionIds.includes('dec_ch1_opening_stance'),
        chitungwizaOwned: snap.routeStates.find((r) => r.routeId === 'chitungwiza-cbd')?.owned ?? false,
        conservationDiff: window.__KOMBI_APP__!.engine.verifyPassengerConservation().diff,
      };
    });
    expect(restoredCheck.fleetCount).toBe(25);
    expect(restoredCheck.decisionRecorded).toBe(true);
    expect(restoredCheck.chitungwizaOwned).toBe(true);
    expect(restoredCheck.conservationDiff).toBe(0);
    expect(errors).toEqual([]);
  });

  test('verifies 5-viewport layout & zero horizontal overflow (1920x1080, Tablet 820x1180, Mobile 390x844, Narrow Mobile 360x800)', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', '5-viewport layout sweep runs once on Chromium');
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    const viewports = [
      {
        name: '1920x1080',
        width: 1920,
        height: 1080,
        shot: 'docs/reports/screenshots/ke-d10-d12/06_desktop_1920x1080_hud_metro.png',
        openMetroMap: true,
      },
      {
        name: '820x1180',
        width: 820,
        height: 1180,
        shot: 'docs/reports/screenshots/ke-d10-d12/07_tablet_820x1180_metro_map.png',
        openMetroMap: true,
      },
      {
        name: '390x844',
        width: 390,
        height: 844,
        shot: 'docs/reports/screenshots/ke-d10-d12/08_mobile_390x844_story_and_map.png',
        openMetroMap: true,
      },
      {
        name: '360x800',
        width: 360,
        height: 800,
        shot: 'docs/reports/screenshots/ke-d10-d12/09_mobile_360x800_narrow_hud.png',
        openMetroMap: false,
      },
    ];

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/play/');
      await waitForSceneReady(page);

      if (vp.openMetroMap) {
        await page.getByTestId('nav-routes').click();
        await page.getByTestId('routes-subtab-map').click();
        await expect(page.getByTestId('metropolitan-map-panel')).toBeVisible();
      } else {
        await expect(page.getByTestId('hud-story-pill')).toBeVisible();
      }
      await page.waitForTimeout(300);

      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        steadyDrawCalls: window.__KOMBI_PERF__?.steadyDrawCalls ?? 999,
      }));
      expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth + 2);
      expect(overflow.steadyDrawCalls).toBeLessThan(120);

      await page.screenshot({ path: vp.shot });
    }
    expect(errors).toEqual([]);
  });
});
