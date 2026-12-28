import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import { createKombiServerApp } from '../../server/src/app';
import { loadServerConfig } from '../../server/src/config';
import { InMemoryDatabaseStore } from '../../server/src/db/memoryStore';

const SHOT_DIR = resolve(process.cwd(), 'docs/reports/screenshots/ke-mp1');

async function bootFreshDrivingPlayer(
  page: import('@playwright/test').Page,
  wsUrl: string,
  viewport: { width: number; height: number }
): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  await page.setViewportSize(viewport);
  await page.goto('/play/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () => Boolean((window as any).__KOMBI_APP__?.isReady?.()),
    undefined,
    { timeout: 60_000 }
  );

  await page.evaluate(async (url) => {
    const app = (window as any).__KOMBI_APP__;
    app.setMultiplayerWsUrl?.(url);
    app.dismissCampaignLaunchForBenchmark?.();
    await app.ensureDrivingOsmReady?.();
    app.enterDrivingMode?.();
    app.setDrivingHudDrawerOpen?.(false);
  }, wsUrl);

  await page.waitForFunction(
    () => Boolean((window as any).__KOMBI_APP__?.isDrivingMode?.()),
    undefined,
    { timeout: 30_000 }
  );
  return errors;
}

test.describe('KE-MP1: Two-Player Live Harare Multiplayer E2E Acceptance Test', () => {
  test('two independent browsers meet at Rezende Rank, see each other 3D vehicles, move, honk/flash, form convoy, disconnect & reconnect', async ({
    browser,
    browserName,
  }) => {
    test.setTimeout(180_000);
    mkdirSync(SHOT_DIR, { recursive: true });

    const config = loadServerConfig({ PORT: '0', HOST: '127.0.0.1' });
    const mpApp = createKombiServerApp({ config, store: new InMemoryDatabaseStore() });
    const { port } = await mpApp.start();
    const wsUrl = `ws://127.0.0.1:${port}/api/ws`;

    const ctxA = await browser.newContext();
    const ctxB = await browser.newContext();
    const pageA = await ctxA.newPage();
    const pageB = await ctxB.newPage();

    try {
      console.log('[KE-MP1] Booting Player A & Player B in parallel...');
      const [errorsA, errorsB] = await Promise.all([
        bootFreshDrivingPlayer(pageA, wsUrl, { width: 1280, height: 760 }),
        bootFreshDrivingPlayer(pageB, wsUrl, { width: 800, height: 520 }),
      ]);
      console.log('[KE-MP1] Both players in Driving Mode! Positioning at Rezende Rank...');

      // Position Player A & Player B facing each other near Rezende Rank
      await Promise.all([
        pageA.evaluate(async () => {
          await (window as any).__KOMBI_APP__.jumpToDrivingCoords?.(0, -14, 0);
        }),
        pageB.evaluate(async () => {
          await (window as any).__KOMBI_APP__.jumpToDrivingCoords?.(3.5, 4, Math.PI);
        }),
      ]);
      console.log('[KE-MP1] Waiting for mutual 3D visibility...');

      // Wait until both players see each other online & rendered in 3D!
      await pageA.waitForFunction(() => {
        const app = (window as any).__KOMBI_APP__;
        const snap = app?.getMultiplayerSnapshot?.();
        return snap?.status === 'connected' && snap?.nearbyCount >= 1 && app?.getRenderedRemotePlayerCount?.() >= 1;
      }, { timeout: 15_000 });
      await pageB.waitForFunction(() => {
        const app = (window as any).__KOMBI_APP__;
        const snap = app?.getMultiplayerSnapshot?.();
        return snap?.status === 'connected' && snap?.nearbyCount >= 1 && app?.getRenderedRemotePlayerCount?.() >= 1;
      }, { timeout: 15_000 });

      // Both players move simultaneously
      await pageA.evaluate(() => (window as any).__KOMBI_APP__.setDrivingTestInput({ throttle: 0.7, brake: 0, steer: 0 }));
      await pageB.evaluate(() => (window as any).__KOMBI_APP__.setDrivingTestInput({ throttle: 0.5, brake: 0, steer: 0 }));
      await pageA.waitForTimeout(1400);
      await pageA.evaluate(() => (window as any).__KOMBI_APP__.setDrivingTestInput(null));
      await pageB.evaluate(() => (window as any).__KOMBI_APP__.setDrivingTestInput(null));

      // Player A honks, flashes headlights, and sends local greeting
      await pageA.evaluate(() => {
        const app = (window as any).__KOMBI_APP__;
        app.sendMultiplayerAction?.('horn');
        app.sendMultiplayerAction?.('flash_lights');
        app.sendMultiplayerChat?.('Sharp sharp at Rezende Rank!');
      });

      await pageB.waitForFunction(() => {
        const snap = (window as any).__KOMBI_APP__?.getMultiplayerSnapshot?.();
        return (
          snap?.recentEvents?.some((e: any) => e.type === 'horn') &&
          snap?.chatMessages?.some((m: any) => String(m.text).includes('Rezende'))
        );
      }, { timeout: 10_000 });

      // Player A invites Player B to a Convoy -> Player B accepts!
      const playerBId = await pageB.evaluate(() => (window as any).__KOMBI_APP__.getMultiplayerSnapshot().playerId);
      await pageA.evaluate((id) => (window as any).__KOMBI_APP__.inviteMultiplayerConvoy?.(id), playerBId);
      await pageB.waitForFunction(
        () => Boolean((window as any).__KOMBI_APP__?.getMultiplayerSnapshot?.()?.pendingConvoyInvite),
        { timeout: 10_000 }
      );
      await pageB.getByTestId('mp-accept-convoy').click();
      await pageA.waitForFunction(
        () => (window as any).__KOMBI_APP__?.getMultiplayerSnapshot?.()?.convoy?.members?.length === 2,
        { timeout: 10_000 }
      );

      if (browserName === 'chromium') {
        await pageA.screenshot({ path: resolve(SHOT_DIR, '01_two_players_rezende_desktop.png') });
        await pageA.getByTestId('mp-status-pill').click();
        await pageA.waitForTimeout(300);
        await pageA.screenshot({ path: resolve(SHOT_DIR, '02_social_drawer_convoy_desktop.png') });
        await pageA.getByTestId('mp-status-pill').click();

        // Mobile 390x844 parity check
        await pageB.setViewportSize({ width: 390, height: 844 });
        await pageB.waitForTimeout(450);
        const mobileOverflow = await pageB.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth
        );
        expect(mobileOverflow).toBeLessThanOrEqual(2);
        await pageB.screenshot({ path: resolve(SHOT_DIR, '03_multiplayer_mobile_390x844.png') });
      }

      // Disconnect Player B -> Player A sees B vanish immediately!
      await pageB.evaluate(() => (window as any).__KOMBI_APP__.disconnectMultiplayer?.());
      await pageA.waitForFunction(
        () => (window as any).__KOMBI_APP__?.getMultiplayerSnapshot?.()?.nearbyCount === 0,
        { timeout: 10_000 }
      );

      // Reconnect Player B -> Player A sees B cleanly again (no duplicate!)
      await pageB.evaluate(() => (window as any).__KOMBI_APP__.reconnectMultiplayer?.());
      await pageA.waitForFunction(
        () =>
          (window as any).__KOMBI_APP__?.getMultiplayerSnapshot?.()?.nearbyCount === 1 &&
          (window as any).__KOMBI_APP__?.getRenderedRemotePlayerCount?.() === 1,
        { timeout: 10_000 }
      );

      const finalSnapA = await pageA.evaluate(() => (window as any).__KOMBI_APP__.getMultiplayerSnapshot());
      if (browserName === 'chromium') {
        writeFileSync(
          resolve(SHOT_DIR, 'ke_mp1_browser_qa.json'),
          JSON.stringify({ browserName, finalSnapA, errorsA, errorsB }, null, 2)
        );
      }

      expect(errorsA).toEqual([]);
      expect(errorsB).toEqual([]);
    } finally {
      await ctxA.close();
      await ctxB.close();
      await mpApp.stop();
    }
  });
});
