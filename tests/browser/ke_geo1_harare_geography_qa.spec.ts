import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const SHOT_DIR = path.resolve(process.cwd(), 'docs/reports/screenshots/ke-geo1');
fs.mkdirSync(SHOT_DIR, { recursive: true });

test.describe('KE-GEO1 — Harare Geographic Reconstruction, Rezende Hub, Mufakose/Vainona & Geo Inspector QA', () => {
  test('Desktop (1366x820): Rezende hub, Geographic Inspector overlay, Mufakose & Vainona 3D rendering', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    const consoleErrors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text());
    });
    page.on('pageerror', (e) => consoleErrors.push(e.message));

    await page.setViewportSize({ width: 1366, height: 820 });
    await page.goto('/play/', { waitUntil: 'domcontentloaded' });
    await page.evaluate(async () => {
      localStorage.clear();
      sessionStorage.clear();
      await new Promise<void>((resolve) => {
        const req = indexedDB.deleteDatabase('kombi-empire-db');
        req.onsuccess = req.onerror = req.onblocked = () => resolve();
      });
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(
      () => Boolean((window as unknown as { __KOMBI_APP__?: { isReady?: () => boolean; isCampaignLaunchOpen?: () => boolean } }).__KOMBI_APP__?.isReady?.()) &&
        Boolean((window as unknown as { __KOMBI_APP__?: { isCampaignLaunchOpen?: () => boolean } }).__KOMBI_APP__?.isCampaignLaunchOpen?.()),
      undefined,
      { timeout: 90_000 }
    );

    await page.getByTestId('origin-rank_protege').click();
    await page.getByTestId('btn-start-fresh-campaign').click();
    await page.getByTestId('btn-drive-top').click();
    await page.waitForFunction(
      () => Boolean((window as unknown as { __KOMBI_APP__?: { isDrivingMode?: () => boolean } }).__KOMBI_APP__?.isDrivingMode?.()),
      undefined,
      { timeout: 45_000 }
    );
    await page.waitForTimeout(1200);

    // 1. Verify Rezende Bus Stop POI and toggle dev Geographic Inspector
    const rezendeInfo = await page.evaluate(() => {
      const app = (window as unknown as {
        __KOMBI_APP__: {
          getDrivingPoi: (id: string) => { id: string; name: string; x: number; z: number } | null;
          setGeoInspectorEnabled: (v: boolean) => boolean;
          getGeoInspectorSnapshot: () => {
            gps: { lat: number; lon: number };
            world: { x: number; z: number; y: number; aslMeters: number };
            districtId: string;
            segment: { id: string; osmWayId: number | null; name: string; lengthMeters: number };
            turnRestrictionCount: number;
          } | null;
        };
      }).__KOMBI_APP__;
      const poi = app.getDrivingPoi('poi_cbd_rank');
      const enabled = app.setGeoInspectorEnabled(true);
      const snap = app.getGeoInspectorSnapshot();
      return { poi, enabled, snap };
    });

    expect(rezendeInfo.poi?.name).toContain('Rezende');
    expect(rezendeInfo.enabled).toBe(true);
    expect(rezendeInfo.snap).not.toBeNull();
    expect(rezendeInfo.snap!.gps.lat).toBeGreaterThan(-17.85);
    expect(rezendeInfo.snap!.gps.lat).toBeLessThan(-17.81);
    expect(rezendeInfo.snap!.gps.lon).toBeGreaterThan(31.03);
    expect(rezendeInfo.snap!.gps.lon).toBeLessThan(31.06);
    expect(rezendeInfo.snap!.turnRestrictionCount).toBeGreaterThan(100);
    await expect(page.getByTestId('geo-inspector-panel')).toBeVisible();
    await expect(page.getByTestId('geo-inspector-panel')).toContainText('KE-GEO1 INSPECTOR');

    await page.screenshot({
      path: path.join(SHOT_DIR, '01_rezende_geo_inspector.png'),
      animations: 'disabled',
    });

    // 2. Disable inspector & verify Mufakose 3D rendering
    await page.evaluate(async () => {
      const app = (window as unknown as {
        __KOMBI_APP__: {
          setGeoInspectorEnabled: (v: boolean) => boolean;
          jumpToDrivingDistrict: (d: string) => Promise<void>;
        };
      }).__KOMBI_APP__;
      app.setGeoInspectorEnabled(false);
      await app.jumpToDrivingDistrict('mufakose');
    });
    await expect(page.getByTestId('geo-inspector-panel')).toBeHidden();
    await page.waitForTimeout(1000);
    await page.screenshot({
      path: path.join(SHOT_DIR, '02_mufakose_3d.png'),
      animations: 'disabled',
    });

    // 3. Verify Vainona 3D rendering
    await page.evaluate(async () => {
      const app = (window as unknown as {
        __KOMBI_APP__: { jumpToDrivingDistrict: (d: string) => Promise<void> };
      }).__KOMBI_APP__;
      await app.jumpToDrivingDistrict('vainona');
    });
    await page.waitForTimeout(1000);
    await page.screenshot({
      path: path.join(SHOT_DIR, '03_vainona_3d.png'),
      animations: 'disabled',
    });

    expect(await page.locator('svg').count()).toBe(0);
    expect(consoleErrors).toEqual([]);
  });
});
