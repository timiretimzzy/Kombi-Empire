import { expect, test } from '@playwright/test';

interface RenderDiagnostics {
  drawCalls: number;
  steadyDrawCalls: number;
  shadowPassDrawCalls: number;
  lastFrameRanShadowPass: boolean;
  triangles: number;
  geometries: number;
  textures: number;
  totalVisibleMeshes: number;
  totalShadowCasters: number;
  groups: { name: string; visibleMeshes: number; shadowCasters: number }[];
}

interface KombiAppDiagHandle {
  isReady: () => boolean;
  engine: {
    setPaused: (p: boolean) => void;
    setSpeed: (s: 1 | 2 | 4) => void;
    tick: (dt: number) => void;
    buyAndInstallVehicleComponent: (vid: string, cid: string) => { ok: boolean };
    getSnapshot: () => {
      rank: { level: 1 | 2 | 3 };
      placedStructures: { instanceId: string; structureId: string; state: string }[];
    };
  };
  enterBuildMode: (defId: string) => void;
  confirmBuildAt: (gx: number, gy: number, rot?: 0 | 90 | 180 | 270) => boolean;
  cancelBuildMode: () => void;
  upgradeRank: () => boolean;
  selectRoute: (routeId: string, focusCamera?: boolean) => void;
  clearSelection: () => void;
  setRouteOverlayEnabled: (enabled: boolean) => void;
  setCameraView: (x: number, y: number, z: number, zoom: number, azimuthDeg?: number) => void;
  setTimeMinutes: (minuteOfDay: number) => void;
  getRenderDiagnostics: () => RenderDiagnostics;
}

test.describe('KE-D2 Draw-Call Budget & Cross-Browser Parity Verification', () => {
  test('verifies Initial Scene and Developed Rank L3 + 4 Operational Structures + Upgraded Fleet + Route Overlay stay strictly < 120 draw calls', async ({
    page,
  }, testInfo) => {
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
          __KOMBI_APP__?: KombiAppDiagHandle;
          __KOMBI_PERF__?: { frameCount: number };
        };
        return Boolean(w.__KOMBI_APP__?.isReady()) && (w.__KOMBI_PERF__?.frameCount ?? 0) >= 10;
      },
      { timeout: 30_000 }
    );

    // 1. Measure Initial Scene at canonical isometric overview (dismiss first-launch modal for benchmark)
    await page.evaluate(async () => {
      const app = (window as unknown as {
        __KOMBI_APP__: KombiAppDiagHandle & { dismissCampaignLaunchForBenchmark?: () => void };
      }).__KOMBI_APP__;
      app.dismissCampaignLaunchForBenchmark?.();
      app.engine.setPaused(true);
      app.setTimeMinutes(10 * 60 + 45);
      app.clearSelection();
      app.setCameraView(0, 0, 0, 0.55, 45);
      for (let i = 0; i < 4; i += 1) {
        await new Promise((r) => requestAnimationFrame(r));
      }
    });

    const initialDiag = await page.evaluate(() => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppDiagHandle }).__KOMBI_APP__;
      return app.getRenderDiagnostics();
    });
    console.log(
      `[DIAG_INITIAL][${testInfo.project.name}] steadyDC=${initialDiag.steadyDrawCalls} shadowDC=${initialDiag.shadowPassDrawCalls} lastDC=${initialDiag.drawCalls} tris=${initialDiag.triangles} geos=${initialDiag.geometries} tex=${initialDiag.textures} visibleMeshes=${initialDiag.totalVisibleMeshes} shadowCasters=${initialDiag.totalShadowCasters}`
    );

    // 2. Build IDENTICAL Developed Rank L3 state across ALL browsers:
    //    - 6 modular upgrades on kombi-2 (wheels, roof expedition rack, offroad bumper guard, xenon DRL, privacy glass, leather interior)
    //    - 4 operational structures (maintenance_workshop, passenger_shelter, commuter_kiosk, security_gate)
    //    - Central Rank upgraded L1 -> L2 -> L3
    //    - Active 3D Route Corridor Overlay enabled (Chitungwiza / Mbare corridor)
    const devState = await page.evaluate(async () => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppDiagHandle }).__KOMBI_APP__;
      app.engine.buyAndInstallVehicleComponent('kombi-2', 'wheel_premium_bitone');
      app.engine.buyAndInstallVehicleComponent('kombi-2', 'roof_expedition_rack');
      app.engine.buyAndInstallVehicleComponent('kombi-2', 'bumper_offroad_guard');
      app.engine.buyAndInstallVehicleComponent('kombi-2', 'light_drl_xenon');
      app.engine.buyAndInstallVehicleComponent('kombi-2', 'win_executive_privacy');
      app.engine.buyAndInstallVehicleComponent('kombi-2', 'int_executive_leather');

      app.enterBuildMode('maintenance_workshop');
      const b1 = app.confirmBuildAt(10, 10, 0);
      app.enterBuildMode('passenger_shelter');
      const b2 = app.confirmBuildAt(12, 11, 90);
      app.enterBuildMode('commuter_kiosk');
      const b3 = app.confirmBuildAt(12, 10, 0);
      app.enterBuildMode('security_gate');
      const b4 = app.confirmBuildAt(10, 12, 0);
      app.cancelBuildMode();

      app.engine.setPaused(false);
      app.engine.setSpeed(4);
      for (let i = 0; i < 140; i += 1) {
        app.engine.tick(0.2);
      }

      const u2 = app.upgradeRank();
      const u3 = app.upgradeRank();

      app.engine.setPaused(true);
      app.setTimeMinutes(10 * 60 + 50);
      app.setRouteOverlayEnabled(true);
      app.selectRoute('mbare-cbd', false);
      app.setCameraView(3.5, 2.0, 2.0, 0.55, 45);

      // Force one shadow refresh frame + 3 steady frames so both steadyDrawCalls & shadowPassDrawCalls are measured accurately!
      app.setTimeMinutes(10 * 60 + 51);
      for (let i = 0; i < 5; i += 1) {
        await new Promise((r) => requestAnimationFrame(r));
      }

      const snap = app.engine.getSnapshot();
      return {
        builtOk: b1 && b2 && b3 && b4,
        upgradedOk: u2 && u3,
        rankLevel: snap.rank.level,
        operationalStructures: snap.placedStructures.filter((s) => s.state === 'operational').length,
        diag: app.getRenderDiagnostics(),
      };
    });

    console.log(
      `[DIAG_DEV_L3][${testInfo.project.name}] rankL=${devState.rankLevel} opStructs=${devState.operationalStructures} steadyDC=${devState.diag.steadyDrawCalls} shadowDC=${devState.diag.shadowPassDrawCalls} lastDC=${devState.diag.drawCalls} tris=${devState.diag.triangles} geos=${devState.diag.geometries} tex=${devState.diag.textures} visibleMeshes=${devState.diag.totalVisibleMeshes} shadowCasters=${devState.diag.totalShadowCasters}`
    );
    console.log(
      `[DIAG_DEV_L3_GROUPS][${testInfo.project.name}]`,
      JSON.stringify(devState.diag.groups)
    );

    expect(devState.builtOk).toBe(true);
    expect(devState.upgradedOk).toBe(true);
    expect(devState.rankLevel).toBe(3);
    expect(devState.operationalStructures).toBe(4);

    // Hard budget enforcement: BOTH Initial Scene AND Developed Rank L3 + 4 operational structures + Route Overlay MUST stay strictly < 120 draw calls!
    expect(initialDiag.steadyDrawCalls).toBeLessThan(120);
    expect(devState.diag.steadyDrawCalls).toBeLessThan(120);
    expect(devState.diag.drawCalls).toBeLessThan(120);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
