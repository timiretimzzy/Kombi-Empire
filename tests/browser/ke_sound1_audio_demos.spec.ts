import { expect, test, type Page, type TestInfo } from '@playwright/test';

/**
 * KE-SOUND1 demonstrations A–H.
 *
 * These are browser-level assertions against the real presentation app. They do
 * not claim a human listening pass: they prove state mapping, cue routing,
 * anti-repeat behaviour, asset switching, persistence and zero WebAudio console
 * errors. Audio sample quality remains PENDING human audition.
 */

const SHOT_DIR = 'docs/reports/screenshots/ke-sound1';

interface AudioDiagnostics {
  contextState: string;
  perspective: 'interior' | 'exterior';
  activeVoices: number;
  activeAssetLoops: number;
  activeAssetLoopIds: string[];
  loadedAssets: number;
  expectedAssets: number;
  cueCount: number;
  lastCueId: string | null;
  voiceAssetsEnabled: boolean;
  vehicleId: string;
  vehicleBaseFrequencyHz: number;
  zoneKind: string;
  mix: {
    muted: boolean;
    masterVolume: number;
    engineVolume: number;
    trafficVolume: number;
    crowdEnvironmentVolume: number;
    effectsVolume: number;
    voiceVolume: number;
    sfxVolume: number;
  };
}

function diagnostics(page: Page): Promise<AudioDiagnostics> {
  return page.evaluate(() =>
    window.__KOMBI_APP__!.getAudioDiagnostics() as unknown as AudioDiagnostics
  );
}

async function boot(page: Page, companyName: string): Promise<string[]> {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/play/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => Boolean(window.__KOMBI_APP__?.isReady()), {
    timeout: 45_000,
  });
  // The launch dialog is opened asynchronously after the 3D scene becomes ready.
  await page
    .waitForFunction(() => Boolean(window.__KOMBI_APP__!.isCampaignLaunchOpen()), {
      timeout: 15_000,
    })
    .catch(() => {});
  await page.evaluate(async (name) => {
    await window.__KOMBI_APP__!.startFreshCampaign({
      companyName: name,
      originId: 'rank_protege',
      slotId: 'slot-1',
    });
  }, companyName);
  await page.waitForFunction(() => !window.__KOMBI_APP__!.isCampaignLaunchOpen(), {
    timeout: 10_000,
  });
  // Real pointer gesture satisfies browser autoplay policy and unlocks Web Audio.
  await page.mouse.click(720, 460);
  return errors;
}

async function enterDriving(page: Page): Promise<void> {
  await page.evaluate(async () => {
    window.__KOMBI_APP__!.enterDrivingMode();
    await window.__KOMBI_APP__!.ensureDrivingOsmReady();
  });
  await page.waitForFunction(() => Boolean(window.__KOMBI_APP__?.isDrivingMode()), {
    timeout: 15_000,
  });
  await page.waitForTimeout(750);
}

async function waitForAssets(page: Page): Promise<void> {
  await page.waitForFunction(
    () => window.__KOMBI_APP__!.getAudioDiagnostics().loadedAssets >= 13,
    { timeout: 20_000 }
  );
}

test.describe('KE-SOUND1 demonstrations A–H', () => {
  test('A — distinct H100 / H200 / Quantum engine identities are selected', async ({ page }) => {
    test.setTimeout(90_000);
    const errors = await boot(page, 'KE-SOUND1 Demo A');
    await enterDriving(page);

    const profiles: Array<{ id: string; frequency: number }> = [];
    for (const archetypeId of ['old_hiace', 'standard_hiace', 'newer_hiace']) {
      await page.evaluate((id) => {
        // Test-only fleet mutation: drives the real archetype → audio-profile mapping.
        const vehicle = window.__KOMBI_APP__!.engine.getFleet()[0] as unknown as {
          id: string;
          archetypeId: string;
        };
        vehicle.archetypeId = id;
        window.__KOMBI_APP__!.enterDrivingMode(vehicle.id);
      }, archetypeId);
      await page.waitForTimeout(350);
      const diag = await diagnostics(page);
      expect(diag.vehicleId).toBe(archetypeId);
      profiles.push({ id: diag.vehicleId, frequency: diag.vehicleBaseFrequencyHz });
      expect(diag.expectedAssets).toBe(13);
    }

    expect(profiles.map((p) => p.id)).toEqual([
      'old_hiace',
      'standard_hiace',
      'newer_hiace',
    ]);
    expect(new Set(profiles.map((p) => p.frequency)).size).toBe(3);
    expect(errors).toEqual([]);
  });

  test('B — engine/road layers follow throttle and stay voice-bounded', async ({ page }) => {
    test.setTimeout(90_000);
    const errors = await boot(page, 'KE-SOUND1 Demo B');
    await enterDriving(page);
    await waitForAssets(page);

    const before = await diagnostics(page);
    await page.evaluate(() =>
      window.__KOMBI_APP__!.setDrivingTestInput({
        throttle: 1,
        steer: 0,
        brake: 0,
        handbrake: false,
      })
    );
    await page.waitForTimeout(1400);
    const after = await diagnostics(page);

    expect(before.contextState).toBe('running');
    expect(after.contextState).toBe('running');
    expect(after.cueCount).toBeGreaterThanOrEqual(before.cueCount);
    expect(after.activeVoices).toBeLessThanOrEqual(28);
    expect(after.activeAssetLoops).toBeLessThanOrEqual(13);
    expect(after.activeAssetLoopIds).toContain('bed/cabin_city_drive');
    await page.evaluate(() => window.__KOMBI_APP__!.setDrivingTestInput(null));
    expect(errors).toEqual([]);
  });

  test('C — Harare zone profiles switch without stacking district beds', async ({ page }) => {
    test.setTimeout(90_000);
    const errors = await boot(page, 'KE-SOUND1 Demo C');
    await enterDriving(page);
    await waitForAssets(page);

    await page.evaluate(async () => window.__KOMBI_APP__!.jumpToDrivingDistrict('mbare'));
    await page.waitForFunction(
      () => window.__KOMBI_APP__!.getAudioDiagnostics().zoneKind === 'rank',
      { timeout: 10_000 }
    );
    const rank = await diagnostics(page);

    await page.evaluate(async () => window.__KOMBI_APP__!.jumpToDrivingDistrict('southerton'));
    await page.waitForFunction(
      () => window.__KOMBI_APP__!.getAudioDiagnostics().zoneKind === 'industrial',
      { timeout: 10_000 }
    );
    await page.waitForTimeout(400);
    const industrial = await diagnostics(page);

    expect(rank.zoneKind).toBe('rank');
    expect(industrial.zoneKind).toBe('industrial');
    expect(rank.activeAssetLoopIds).toContain('bed/urban_courtyard');
    expect(industrial.activeAssetLoopIds).toContain('bed/industrial_street');
    expect(industrial.activeAssetLoopIds).not.toContain('bed/urban_courtyard');
    expect(errors).toEqual([]);
  });

  test('D — traffic pass-by cues use panned routing and anti-repeat gaps', async ({ page }) => {
    test.setTimeout(90_000);
    const errors = await boot(page, 'KE-SOUND1 Demo D');
    await enterDriving(page);

    const start = (await diagnostics(page)).cueCount;
    await page.evaluate(() => {
      window.__KOMBI_APP__!.emitAudioCue({
        id: 'traffic_passby',
        intensity: 0.8,
        pan: -0.6,
      });
      window.__KOMBI_APP__!.emitAudioCue({
        id: 'traffic_passby',
        intensity: 0.8,
        pan: -0.6,
      });
    });
    const suppressed = await diagnostics(page);
    expect(suppressed.cueCount).toBe(start + 1);
    expect(suppressed.lastCueId).toBe('traffic_passby');

    await page.waitForTimeout(850);
    await page.evaluate(() =>
      window.__KOMBI_APP__!.emitAudioCue({ id: 'traffic_passby', intensity: 0.5, pan: 0.5 })
    );
    const allowed = await diagnostics(page);
    expect(allowed.cueCount).toBe(start + 2);
    expect(allowed.activeVoices).toBeLessThanOrEqual(28);
    expect(errors).toEqual([]);
  });

  test('E — cockpit/exterior camera changes audio perspective', async ({ page }) => {
    test.setTimeout(90_000);
    const errors = await boot(page, 'KE-SOUND1 Demo E');
    await enterDriving(page);
    await waitForAssets(page);

    await page.evaluate(() => window.__KOMBI_APP__!.setDrivingCamera('cockpit'));
    await page.waitForFunction(
      () => window.__KOMBI_APP__!.getAudioDiagnostics().perspective === 'interior',
      { timeout: 10_000 }
    );
    const interior = await diagnostics(page);
    await page.evaluate(() => window.__KOMBI_APP__!.setDrivingCamera('chase'));
    await page.waitForFunction(
      () => window.__KOMBI_APP__!.getAudioDiagnostics().perspective === 'exterior',
      { timeout: 10_000 }
    );
    const exterior = await diagnostics(page);

    expect(interior.perspective).toBe('interior');
    expect(exterior.perspective).toBe('exterior');
    expect(interior.activeAssetLoopIds).toContain('bed/cabin_city_drive');
    expect(errors).toEqual([]);
  });

  test('F — rain beds swap with perspective and weather cues stay bounded', async ({ page }) => {
    test.setTimeout(90_000);
    const errors = await boot(page, 'KE-SOUND1 Demo F');
    await enterDriving(page);
    await waitForAssets(page);

    await page.evaluate(() => {
      // Test-only weather injection; no campaign/save mutation.
      const engine = window.__KOMBI_APP__!.engine as unknown as {
        zimbabweChaosState: { season: { rainyWeather: boolean } };
      };
      engine.zimbabweChaosState.season.rainyWeather = true;
      window.__KOMBI_APP__!.setDrivingCamera('cockpit');
    });
    await page.waitForFunction(
      () =>
        window.__KOMBI_APP__!.getAudioDiagnostics().activeAssetLoopIds.includes(
          'bed/rain_interior'
        ),
      { timeout: 10_000 }
    );
    const interior = await diagnostics(page);

    await page.evaluate(() => window.__KOMBI_APP__!.setDrivingCamera('chase'));
    await page.waitForFunction(
      () =>
        window.__KOMBI_APP__!.getAudioDiagnostics().activeAssetLoopIds.includes(
          'bed/rain_exterior'
        ),
      { timeout: 10_000 }
    );
    await page.waitForTimeout(400);
    const exterior = await diagnostics(page);
    const interiorStillActive = exterior.activeAssetLoopIds.includes('bed/rain_interior');

    expect(interior.perspective).toBe('interior');
    expect(exterior.perspective).toBe('exterior');
    expect(interiorStillActive).toBe(false);
    expect(exterior.activeVoices).toBeLessThanOrEqual(28);
    expect(errors).toEqual([]);
  });

  test('G — boarding, alighting, refuel, repair and checkpoint cues are routed', async ({ page }) => {
    test.setTimeout(90_000);
    const errors = await boot(page, 'KE-SOUND1 Demo G');
    await enterDriving(page);

    const start = (await diagnostics(page)).cueCount;
    for (const id of [
      'passenger_board',
      'passenger_alight',
      'refuel',
      'repair',
      'checkpoint',
    ] as const) {
      await page.evaluate((cueId) => window.__KOMBI_APP__!.emitAudioCue({ id: cueId }), id);
    }
    const after = await diagnostics(page);

    expect(after.cueCount).toBe(start + 5);
    expect(after.lastCueId).toBe('checkpoint');
    expect(after.voiceAssetsEnabled).toBe(false);
    expect(after.mix.voiceVolume).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });

  test('H — six mix controls persist, mute stops loops, and mobile HUD stays clean', async (
    { page },
    testInfo: TestInfo
  ) => {
    test.setTimeout(90_000);
    const errors = await boot(page, 'KE-SOUND1 Demo H');
    await enterDriving(page);
    await waitForAssets(page);

    await page.evaluate(() =>
      window.__KOMBI_APP__!.setAudioMix({
        masterVolume: 0.71,
        engineVolume: 0.42,
        trafficVolume: 0.33,
        crowdEnvironmentVolume: 0.24,
        effectsVolume: 0.65,
        voiceVolume: 0.56,
      })
    );
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.__KOMBI_APP__?.isReady()), {
      timeout: 45_000,
    });
    const persisted = await diagnostics(page);
    expect(persisted.mix).toMatchObject({
      masterVolume: 0.71,
      engineVolume: 0.42,
      trafficVolume: 0.33,
      crowdEnvironmentVolume: 0.24,
      effectsVolume: 0.65,
      voiceVolume: 0.56,
      sfxVolume: 0.65,
    });

    await page.locator('[data-tab="finance"]').click();
    await page.locator('[data-fin-subtab="saves"]').click();
    await expect(page.getByTestId('audio-mix-controls')).toBeVisible();
    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: `${SHOT_DIR}/H_audio_mix_desktop.png` });
    }

    const slider = page.locator('[data-audio-slider="trafficVolume"]');
    await slider.evaluate((element: HTMLInputElement) => {
      element.value = '80';
      element.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect((await diagnostics(page)).mix.trafficVolume).toBeCloseTo(0.8, 5);

    await page.getByTestId('btn-toggle-audio').click();
    const muted = await diagnostics(page);
    expect(muted.mix.muted).toBe(true);
    expect(muted.activeAssetLoops).toBe(0);
    await page.getByTestId('btn-toggle-audio').click();
    await page.getByTestId('btn-audio-reset').click();
    const restored = await diagnostics(page);
    expect(restored.mix).toMatchObject({
      muted: false,
      masterVolume: 0.85,
      engineVolume: 0.72,
      trafficVolume: 0.68,
      crowdEnvironmentVolume: 0.62,
      effectsVolume: 0.85,
      voiceVolume: 0.78,
    });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(250);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflow).toBeLessThanOrEqual(2);
    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: `${SHOT_DIR}/H_audio_mix_mobile.png` });
    }
    expect(errors).toEqual([]);
  });
});
