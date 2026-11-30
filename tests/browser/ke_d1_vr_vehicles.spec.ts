import { expect, test } from '@playwright/test';

interface KombiAppHandle {
  isReady: () => boolean;
  openGarage: (vehicleId?: string, mode?: 'inspect' | 'dealership') => void;
  closeGarage: () => void;
  setInspectorAngle: (preset: string, immediate?: boolean) => void;
  showStudioComparison: (layout?: 'abreast' | 'tandem') => void;
  selectVehicle: (id: string, focusCamera?: boolean) => void;
  clearSelection: () => void;
  focusKombiCloseUp: (vehicleId: string, zoom?: number, azimuthDeg?: number) => void;
  setTimeMinutes: (minuteOfDay: number) => void;
  engine: {
    setPaused: (p: boolean) => void;
    setSpeed: (s: 1 | 2 | 4) => void;
    tick: (dt: number) => void;
    getSnapshot: () => {
      fleet: { id: string; position: { x: number; y: number } }[];
    };
  };
}

interface KombiPerfHandle {
  fps: number;
  drawCalls: number;
  frameCount: number;
}

/**
 * KE-D1-VR Mandatory Browser Visual Evidence Suite (Desktop Chrome).
 * Captures all 6 required views (Front Ortho, Front 3/4, Side Ortho, Rear 3/4, Rear Ortho, Interior)
 * for all 3 Toyota HiAce generations + live Three.js side-by-side comparison sheets + Harare city close-up.
 */
test.describe('KE-D1-VR Hero Vehicle Visual Evidence Capture', () => {
  test('captures all 6 views per HiAce generation, 3-van comparison sheets & city close-up in live WebGL', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'High-res visual review sheets captured on Desktop Chrome');

    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text());
    });
    page.on('pageerror', (e) => pageErrors.push(e.message));

    await page.goto('/play/');
    await page.waitForFunction(
      () => {
        const w = window as unknown as {
          __KOMBI_APP__?: KombiAppHandle;
          __KOMBI_PERF__?: KombiPerfHandle;
        };
        return Boolean(w.__KOMBI_APP__?.isReady()) && (w.__KOMBI_PERF__?.frameCount ?? 0) >= 8;
      },
      { timeout: 30_000 }
    );

    // Pause cleanly in bright morning Harare sun
    await page.evaluate(() => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__;
      app.engine.setPaused(true);
      app.setTimeMinutes(10 * 60 + 45);
    });

    const outDir = 'docs/reports/screenshots/ke-d1-vr/browser';

    // Capture all 6 mandatory camera angles for each of the 3 generations (clean canvas crop + full UI!)
    const vehicles: { id: string; slug: string }[] = [
      { id: 'kombi-1', slug: 'h100' },
      { id: 'kombi-2', slug: 'h200' },
      { id: 'kombi-3', slug: 'quantum' },
    ];

    const views: { preset: string; suffix: string }[] = [
      { preset: 'frontOrtho', suffix: '01_front_ortho' },
      { preset: 'front34', suffix: '02_front34' },
      { preset: 'side', suffix: '03_side_ortho' },
      { preset: 'rear34', suffix: '04_rear34' },
      { preset: 'rearOrtho', suffix: '05_rear_ortho' },
      { preset: 'cabin', suffix: '06_interior' },
    ];

    for (const veh of vehicles) {
      await page.evaluate((vid) => {
        const app = (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__;
        app.openGarage(vid, 'inspect');
      }, veh.id);
      await expect(page.getByTestId('vehicle-inspector-canvas')).toBeVisible();
      await page.waitForTimeout(260);

      const studioCanvas = page.getByTestId('vehicle-inspector-canvas');
      for (const view of views) {
        await page.evaluate((preset) => {
          const app = (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__;
          app.setInspectorAngle(preset, true);
        }, view.preset);
        await page.waitForTimeout(160);
        // Capture clean 3D studio canvas for crisp automotive visual inspection
        await studioCanvas.screenshot({ path: `${outDir}/${veh.slug}_${view.suffix}.png` });
      }
    }

    // Capture full Garage UI shot with refined H200 Siyaya (showing metallic green clearcoat + revolved chrome alloys!)
    await page.evaluate(() => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__;
      app.openGarage('kombi-2', 'inspect');
      app.setInspectorAngle('front34', true);
    });
    await page.waitForTimeout(240);
    await page.screenshot({ path: `${outDir}/garage_studio_h200_ui.png` });

    // Capture live Three.js WebGL 3-Generation Side-by-Side Comparison Sheets!
    const studioCanvas = page.getByTestId('vehicle-inspector-canvas');
    await page.evaluate(() => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__;
      app.showStudioComparison('abreast');
    });
    await page.waitForTimeout(240);
    await studioCanvas.screenshot({ path: `${outDir}/comparison_browser_front34.png` });

    await page.evaluate(() => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__;
      app.showStudioComparison('tandem');
    });
    await page.waitForTimeout(240);
    await studioCanvas.screenshot({ path: `${outDir}/comparison_browser_side_ortho.png` });

    // Close garage & capture refined kombi driving live in the Harare city scene!
    await page.evaluate(async () => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__;
      app.closeGarage();
      app.engine.setPaused(false);
      app.engine.setSpeed(2);
      for (let i = 0; i < 400; i += 1) {
        app.engine.tick(0.08);
        const k2 = app.engine.getSnapshot().fleet.find((v) => v.id === 'kombi-2');
        if (k2 && k2.position.y >= 7.8 && k2.position.y <= 9.0 && k2.position.x >= 6.0 && k2.position.x <= 11.5) {
          break;
        }
      }
      app.engine.setPaused(true);
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      app.selectVehicle('kombi-2', false);
      app.focusKombiCloseUp('kombi-2', 3.4, 36);
    });
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${outDir}/city_kombi_refined.png` });

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
