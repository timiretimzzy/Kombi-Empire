import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const OUT_DIR = path.resolve(process.cwd(), 'docs/reports/screenshots/ke-geo4r');

async function waitForDrivingReady(page: import('@playwright/test').Page): Promise<void> {
  await page.waitForFunction(() => {
    const app = (window as unknown as { __KOMBI_APP__?: { isDrivingMode: () => boolean } }).__KOMBI_APP__;
    return Boolean(app && app.isDrivingMode());
  }, { timeout: 30_000 });
}

test.describe('KE-GEO4R: Major Flyover & Interchange Visual Reconstruction + Continuous Traversal QA', () => {
  test('captures full 8-angle Mbudzi/Trabablas & Mbare visual review, continuous traversal, and performance telemetry', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(240_000);
    fs.mkdirSync(OUT_DIR, { recursive: true });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });

    await page.setViewportSize({ width: 1366, height: 820 });
    await page.goto('/play/', { waitUntil: 'domcontentloaded' });
    await page.evaluate(async () => {
      localStorage.clear();
      sessionStorage.clear();
      await new Promise<void>((res) => {
        const req = indexedDB.deleteDatabase('kombi-empire-db');
        req.onsuccess = req.onerror = req.onblocked = () => res();
      });
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(
      () =>
        Boolean((window as unknown as { __KOMBI_APP__?: { isReady?: () => boolean } }).__KOMBI_APP__?.isReady?.()) &&
        Boolean((window as unknown as { __KOMBI_APP__?: { isCampaignLaunchOpen?: () => boolean } }).__KOMBI_APP__?.isCampaignLaunchOpen?.()),
      undefined,
      { timeout: 90_000 }
    );

    await page.getByTestId('origin-rank_protege').click();
    await page.getByTestId('btn-start-fresh-campaign').click();
    await page.getByTestId('btn-drive-top').click();
    await waitForDrivingReady(page);
    await page.evaluate(async () => {
      const app = (window as unknown as {
        __KOMBI_APP__: {
          ensureDrivingOsmReady: () => Promise<unknown>;
          setDrivingHudDrawerOpen?: (open: boolean) => void;
        };
      }).__KOMBI_APP__;
      await app.ensureDrivingOsmReady();
      app.setDrivingHudDrawerOpen?.(false);
    });
    await page.waitForTimeout(800);

    const shot = async (name: string) => {
      if (browserName === 'chromium') {
        await page.screenshot({ path: path.join(OUT_DIR, name) });
      }
    };

    const setCam = async (
      pos: { x: number; y: number; z: number },
      lookAt: { x: number; y: number; z: number },
      fov = 50
    ) => {
      await page.evaluate(
        ({ p, l, f }) => {
          (window as unknown as {
            __KOMBI_APP__: {
              setDrivingCameraOverride?: (
                pos: { x: number; y: number; z: number },
                lookAt: { x: number; y: number; z: number },
                fov?: number
              ) => void;
            };
          }).__KOMBI_APP__.setDrivingCameraOverride?.(p, l, f);
        },
        { p: pos, l: lookAt, f: fov }
      );
      await page.waitForTimeout(450);
    };

    const clearCam = async () => {
      await page.evaluate(() => {
        (window as unknown as {
          __KOMBI_APP__: { clearDrivingCameraOverride?: () => void };
        }).__KOMBI_APP__.clearDrivingCameraOverride?.();
      });
      await page.waitForTimeout(450);
    };

    const jump = async (x: number, z: number, headingRad: number) => {
      await page.evaluate(
        async ({ tx, tz, th }) => {
          const app = (window as unknown as {
            __KOMBI_APP__: {
              jumpToDrivingCoords?: (x: number, z: number, h?: number) => Promise<void>;
            };
          }).__KOMBI_APP__;
          await app.jumpToDrivingCoords?.(tx, tz, th);
        },
        { tx: x, tz: z, th: headingRad }
      );
      await page.waitForTimeout(1600);
    };

    const getSnap = async () =>
      page.evaluate(() =>
        (window as unknown as {
          __KOMBI_APP__: { getGeoInspectorSnapshot: () => any };
        }).__KOMBI_APP__.getGeoInspectorSnapshot()
      );

    // =========================================================================
    // PART A: MBUDZI / TRABABLAS INTERCHANGE (8 ANGLES + LIVE TRAFFIC)
    // =========================================================================
    await jump(-6464, 10010, Math.atan2(-30, 52));
    const mbudziSnap = await getSnap();
    const mbudziBaseY = mbudziSnap.world.y - 6.4;

    // 1. Wide Aerial Overview (complete interchange footprint)
    await setCam(
      { x: -6490, y: mbudziBaseY + 215, z: 10185 },
      { x: -6490, y: mbudziBaseY + 3, z: 10005 },
      52
    );
    await shot('mbudzi_01_wide_aerial.png');

    // 2. High-Quality Isometric Overview (38-deg architectural view)
    await setCam(
      { x: -6315, y: mbudziBaseY + 86, z: 10140 },
      { x: -6485, y: mbudziBaseY + 4, z: 10005 },
      46
    );
    await shot('mbudzi_02_isometric_overview.png');

    // 3. Close-up of Interchange Ramps, MSE Walls & Sculpted Barriers
    await setCam(
      { x: -6398, y: mbudziBaseY + 18, z: 10045 },
      { x: -6468, y: mbudziBaseY + 5, z: 10012 },
      48
    );
    await shot('mbudzi_03_ramp_closeup.png');

    // 4. Side View Showing Multiple Elevation Levels, 3D Girders & Sculpted V-Piers
    await setCam(
      { x: -6412, y: mbudziBaseY + 4.8, z: 10002 },
      { x: -6468, y: mbudziBaseY + 4.4, z: 10015 },
      48
    );
    await shot('mbudzi_04_side_multilevel.png');

    // 5. Driving Approach (normal chase camera climbing Simon Mazorodze viaduct)
    await clearCam();
    await jump(-6428, 9948, Math.atan2(-30, 52));
    await shot('mbudzi_05_driving_approach.png');

    // 6. Driving Underneath Elevated Simon Mazorodze Viaduct
    await jump(-6482, 10010, Math.atan2(45, 22));
    await setCam(
      { x: -6436, y: mbudziBaseY + 2.8, z: 9998 },
      { x: -6484, y: mbudziBaseY + 4.6, z: 10014 },
      54
    );
    await shot('mbudzi_06_driving_underneath.png');

    // 7. Driving Over Elevated +6.4 m Simon Mazorodze Deck (with F8 Inspector)
    await clearCam();
    await jump(-6464, 10010, Math.atan2(-30, 52));
    await page.keyboard.press('F8');
    await page.waitForTimeout(350);
    const mbudziDeckSnap = await getSnap();
    await shot('mbudzi_07_driving_over.png');
    await page.keyboard.press('F8');
    await page.waitForTimeout(200);

    // 8. Multi-Level Live Traffic Simultaneously Using Upper & Lower Levels
    await setCam(
      { x: -6382, y: mbudziBaseY + 44, z: 10092 },
      { x: -6480, y: mbudziBaseY + 4, z: 10005 },
      48
    );
    await page.waitForTimeout(900);
    await shot('mbudzi_08_multilevel_traffic.png');

    // =========================================================================
    // PART B: MBARE FLYOVER COMPLEX (8 ANGLES + CONTINUOUS TRAVERSAL)
    // =========================================================================
    await clearCam();
    await jump(-806.6, 1803.3, Math.atan2(-29, -51));
    const mbareDeckSnap = await getSnap();
    const mbareBaseY = mbareDeckSnap.world.y - 5.8;

    // 1. Wide Aerial Overview of Mbare Flyover Complex
    await setCam(
      { x: -805, y: mbareBaseY + 170, z: 1905 },
      { x: -805, y: mbareBaseY + 3, z: 1735 },
      52
    );
    await shot('mbare_01_wide_aerial.png');

    // 2. Isometric Overview of Twin Viaducts & Open Steel Balustrades
    await setCam(
      { x: -705, y: mbareBaseY + 62, z: 1845 },
      { x: -810, y: mbareBaseY + 4, z: 1765 },
      46
    );
    await shot('mbare_02_isometric_overview.png');

    // 3. Close-up of Approach Ramp, Abutment & Open Steel Balustrade
    await setCam(
      { x: -772, y: mbareBaseY + 14, z: 1838 },
      { x: -808, y: mbareBaseY + 4.8, z: 1796 },
      48
    );
    await shot('mbare_03_ramp_closeup.png');

    // 4. Side View Showing 1970s Viaduct I-Beams, Twin Portal Bents & Lytton Rd Below
    await setCam(
      { x: -758, y: mbareBaseY + 4.6, z: 1780 },
      { x: -815, y: mbareBaseY + 4.2, z: 1792 },
      48
    );
    await shot('mbare_04_side_multilevel.png');

    // 5. Driving Approach Climbing Abdel Gamal Nasser
    await clearCam();
    await jump(-774, 1852, Math.atan2(-29, -51));
    await shot('mbare_05_driving_approach.png');

    // 6. Driving Underneath on Lytton Road Beneath Flyover
    await jump(-826, 1798, Math.atan2(45, -24));
    await shot('mbare_06_driving_underneath.png');

    // 7. Driving Over Elevated Abdel Gamal Nasser Deck (Centered in LHT Lane + F8)
    await jump(-806.6, 1803.3, Math.atan2(-29, -51));
    await page.keyboard.press('F8');
    await page.waitForTimeout(350);
    await shot('mbare_07_driving_over.png');
    await page.keyboard.press('F8');
    await page.waitForTimeout(200);

    // 8. Multi-Level Live Traffic on Mbare Upper & Lower Carriageways
    await setCam(
      { x: -735, y: mbareBaseY + 34, z: 1825 },
      { x: -812, y: mbareBaseY + 4, z: 1785 },
      48
    );
    await page.waitForTimeout(900);
    await shot('mbare_08_multilevel_traffic.png');
    await clearCam();

    // =========================================================================
    // PART C: CONTINUOUS DRIVING TRAVERSAL (OVER + UNDER MBARE & OVER MBUDZI)
    // =========================================================================
    const runContinuousDrive = async (
      startX: number,
      startZ: number,
      headingRad: number,
      durationMs: number
    ) => {
      await jump(startX, startZ, headingRad);
      const samples: Array<{ x: number; z: number; y: number; speedKmh: number }> = [];
      await page.evaluate(() => {
        (window as unknown as {
          __KOMBI_APP__: { setDrivingTestInput: (i: any) => void };
        }).__KOMBI_APP__.setDrivingTestInput({ throttle: 1.0, brake: 0, steer: 0 });
      });
      const stepCount = Math.floor(durationMs / 150);
      for (let i = 0; i < stepCount; i += 1) {
        await page.waitForTimeout(150);
        const s = await getSnap();
        samples.push({
          x: s.world.x,
          z: s.world.z,
          y: s.world.y,
          speedKmh: s.traffic?.averageSpeedKmh ?? 0,
        });
      }
      await page.evaluate(() => {
        (window as unknown as {
          __KOMBI_APP__: { setDrivingTestInput: (i: any) => void };
        }).__KOMBI_APP__.setDrivingTestInput(null);
      });
      const first = samples[0];
      const last = samples[samples.length - 1];
      let maxJumpY = 0;
      for (let i = 1; i < samples.length; i += 1) {
        maxJumpY = Math.max(maxJumpY, Math.abs(samples[i].y - samples[i - 1].y));
      }
      const distM = Math.hypot(last.x - first.x, last.z - first.z);
      return {
        distM: Number(distM.toFixed(1)),
        startY: first.y,
        endY: last.y,
        maxJumpY: Number(maxJumpY.toFixed(3)),
        minY: Number(Math.min(...samples.map((p) => p.y)).toFixed(2)),
        maxY: Number(Math.max(...samples.map((p) => p.y)).toFixed(2)),
      };
    };

    const mbareOverDrive = await runContinuousDrive(-786, 1836, Math.atan2(-29, -51), 5000);
    const mbareUnderDrive = await runContinuousDrive(-840, 1806, Math.atan2(45, -24), 5000);
    const mbudziOverDrive = await runContinuousDrive(-6446, 9980, Math.atan2(-30, 52), 5000);

    // =========================================================================
    // PART D: PERFORMANCE & MOBILE OVERFLOW TELEMETRY
    // =========================================================================
    const perf = await page.evaluate(async () => {
      const frames: number[] = [];
      let last = performance.now();
      await new Promise<void>((resolve) => {
        const tick = (now: number) => {
          frames.push(now - last);
          last = now;
          if (frames.length >= 60) resolve();
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      frames.sort((a, b) => a - b);
      const avgMs = frames.reduce((a, b) => a + b, 0) / frames.length;
      const p99Ms = frames[Math.min(frames.length - 1, Math.floor(frames.length * 0.99))];
      const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
      return {
        avgFrameMs: Number(avgMs.toFixed(2)),
        avgFps: Number((1000 / Math.max(1, avgMs)).toFixed(1)),
        p99FrameMs: Number(p99Ms.toFixed(2)),
        heapMb: mem ? Number((mem.usedJSHeapSize / (1024 * 1024)).toFixed(1)) : null,
      };
    });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(450);
    await shot('mbudzi_09_mobile_390x844.png');
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );

    if (browserName === 'chromium') {
      fs.writeFileSync(
        path.join(OUT_DIR, 'ke_geo4r_metrics.json'),
        JSON.stringify(
          {
            browserName,
            perf,
            mobileOverflow,
            mbudziDeckSnap: mbudziDeckSnap.elevated,
            mbareDeckSnap: mbareDeckSnap.elevated,
            traversals: { mbareOverDrive, mbareUnderDrive, mbudziOverDrive },
            errors,
          },
          null,
          2
        )
      );
    }

    expect(errors).toEqual([]);
    expect(mbudziDeckSnap.elevated.kind).toBe('flyover_interchange');
    expect(mbudziDeckSnap.elevated.deckLiftMeters).toBeGreaterThanOrEqual(6.0);
    expect(mbareDeckSnap.elevated.kind).toBe('flyover_interchange');
    expect(mbareDeckSnap.elevated.deckLiftMeters).toBeGreaterThanOrEqual(5.5);

    // Continuous traversal assertions: moves forward cleanly with zero vertical teleports!
    expect(mbareOverDrive.distM).toBeGreaterThan(20);
    expect(mbareOverDrive.maxJumpY).toBeLessThan(1.2);
    expect(mbareUnderDrive.distM).toBeGreaterThan(20);
    expect(mbareUnderDrive.maxJumpY).toBeLessThan(1.2);
    expect(mbudziOverDrive.distM).toBeGreaterThan(20);
    expect(mbudziOverDrive.maxJumpY).toBeLessThan(1.2);

    expect(perf.avgFps).toBeGreaterThanOrEqual(25);
    expect(mobileOverflow).toBeLessThanOrEqual(2);
  });
});
