import fs from 'node:fs/promises';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';

/**
 * KE-UI1 — road-first driving HUD layout, duplication and state-coverage QA.
 *
 * This suite starts a genuine fresh campaign, enters Driving Mode and replaces
 * the old "shrink the cards" checks with measurable gates:
 *   - top strip <= 64 px, one navigation cue, no persistent centre panel
 *   - one visible destination, one visible passenger count, one prompt
 *   - no overlap among HUD edge anchors and no mobile overflow/clipping
 *   - all PO-required states captured as real in-game screenshots
 * The protected testid contract remains intact.
 */

const SHOT_DIR = path.resolve(process.cwd(), 'docs/reports/screenshots/ke-ui1');
const FIRST_SHIFT_SHOT_DIR = path.resolve(process.cwd(), 'docs/reports/screenshots/ke-first-shift1');

const PRESERVED_HUD_TESTIDS = [
  'drv-passenger-trip',
  'btn-drv-missions',
  'btn-drv-map-mode',
  'btn-drv-assist',
  'btn-exit-driving',
  'drv-turn-guidance',
  'drv-driving-onboarding',
  'btn-drv-interact',
  'driving-touch-controls',
  'input-drv-sensitivity',
  'drv-enforcement-status',
  'drv-stop-status',
  'drv-context-hint',
];

interface HararePoiHook {
  id: string;
  name: string;
  x: number;
  z: number;
}

interface SummaryHook {
  speedingCautionsThisSession: number;
  speedingCitationsThisSession: number;
  nearbyPrompt: { kind: string; canExecute: boolean; label: string } | null;
  guidance: { offRoute: boolean };
  lastNotification: string | null;
}

interface DrivingSessionHook {
  physics: {
    x: number;
    z: number;
    vx: number;
    vz: number;
    headingRad: number;
    speedMs: number;
    speedKmh: number;
    forwardSpeedMs: number;
    speedLimitKmh: number;
    wrongWay: boolean;
  };
  getSummary: () => SummaryHook;
  observeMobilePatrolSpeeding: (params: {
    sourceId: string;
    activity: { enforcementPresence: number };
  }) => { kind: string } | null;
}

interface KombiAppHook {
  isReady: () => boolean;
  isCampaignLaunchOpen: () => boolean;
  engine: {
    getSnapshot: () => {
      onboardingGuide: { skipped: boolean; minimized: boolean };
      missionBoard: { mission: { id: string; title: string; chapterNumber: number; sequenceIndex: number }; availability: string; optionalBonusClaimed: boolean }[];
      financeLedger: { transactions: { id: string; category: string; amount: number; entityId?: string }[] };
    };
    abandonCampaignMission: () => boolean;
    startCampaignMission: (missionId: string) => { ok: boolean };
    markOnboardingStep: (stepId: string) => boolean;
  };
  enterDrivingMode: (vehicleId?: string) => boolean;
  isDrivingMode: () => boolean;
  getDrivingSession: () => DrivingSessionHook | null;
  getDrivingPoi: (id: string) => HararePoiHook | null;
  ensureDrivingOsmReady: () => Promise<{ osmHydrated: boolean }>;
  setDrivingCamera: (mode: 'chase' | 'far_chase' | 'hood' | 'cockpit') => void;
  setDrivingTestInput: (
    input: null | { throttle: number; steer: number; brake: number; handbrake: boolean }
  ) => void;
}

const FORBIDDEN_PLAYER_COPY = [
  'real harare osm',
  'tertiary',
  'off-screen',
  'sim tier',
  'schema v12',
  'devresettoken',
  'devverificationtoken',
];

async function assertNoDeveloperCopy(page: Page, stage: string): Promise<void> {
  const text = ((await page.locator('body').textContent()) ?? '').toLowerCase();
  for (const term of FORBIDDEN_PLAYER_COPY) {
    expect(text, `${stage}: leaked player-facing copy "${term}"`).not.toContain(term);
  }
}

async function getPoi(page: Page, id: string): Promise<HararePoiHook> {
  const poi = await page.evaluate(
    (poiId) => (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__.getDrivingPoi(poiId),
    id
  );
  expect(poi, `Missing driving POI ${id}`).not.toBeNull();
  return poi as HararePoiHook;
}

async function placeKombiAt(page: Page, poi: HararePoiHook): Promise<void> {
  await page.evaluate(({ x, z }) => {
    const app = (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__;
    const session = app.getDrivingSession();
    if (!session) throw new Error('No active driving session');
    session.physics.x = x;
    session.physics.z = z;
    session.physics.vx = 0;
    session.physics.vz = 0;
    session.physics.speedKmh = 0;
    session.physics.forwardSpeedMs = 0;
    app.setDrivingTestInput(null);
  }, { x: poi.x, z: poi.z });
}

/**
 * Seed a genuine physics velocity vector instead of writing only the derived
 * speedKmh field, which the next physics tick recomputes from vx/vz.
 */
async function setKombiSpeed(
  page: Page,
  speedKmh: number,
  options: {
    useCurrentLimitOffset?: number;
    observeSpeeding?: boolean;
    holdThrottle?: boolean;
  } = {}
): Promise<void> {
  await page.evaluate(
    ({ requestedKmh, limitOffset, observeSpeeding, holdThrottle }) => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__;
      const session = app.getDrivingSession();
      if (!session) throw new Error('No active driving session');
      const targetKmh = limitOffset
        ? Math.min(150, Math.max(requestedKmh, session.physics.speedLimitKmh + limitOffset))
        : requestedKmh;
      const speedMs = targetKmh / 3.6;
      const heading = session.physics.headingRad;
      session.physics.vx = Math.sin(heading) * speedMs;
      session.physics.vz = Math.cos(heading) * speedMs;
      session.physics.speedMs = speedMs;
      session.physics.speedKmh = targetKmh;
      session.physics.forwardSpeedMs = speedMs;
      app.setDrivingTestInput(
        holdThrottle ? { throttle: 1, steer: 0, brake: 0, handbrake: false } : null
      );
      if (observeSpeeding) {
        session.observeMobilePatrolSpeeding({
          sourceId: 'ke_ui1_hud_qa',
          activity: { enforcementPresence: 0.9 },
        });
      }
    },
    {
      requestedKmh: speedKmh,
      limitOffset: options.useCurrentLimitOffset ?? 0,
      observeSpeeding: options.observeSpeeding ?? false,
      holdThrottle: options.holdThrottle ?? false,
    }
  );
}

async function waitForPromptKind(page: Page, kind: string, canExecute: boolean): Promise<void> {
  await page.waitForFunction(
    ([expectedKind, expectedCanExecute]) => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__;
      const prompt = app.getDrivingSession()?.getSummary().nearbyPrompt;
      return prompt?.kind === expectedKind && prompt.canExecute === expectedCanExecute;
    },
    [kind, canExecute] as [string, boolean],
    { timeout: 10_000 }
  );
}

async function readLayout(page: Page) {
  return page.evaluate(() => {
    const rectOf = (selector: string) => {
      const element = document.querySelector<HTMLElement>(selector);
      if (!element) throw new Error(`Missing layout element: ${selector}`);
      return element.getBoundingClientRect();
    };
    const isVisible = (element: Element | null): boolean => {
      if (!element) return false;
      const r = element.getBoundingClientRect();
      const s = getComputedStyle(element);
      return r.width > 4 && r.height > 4 && s.display !== 'none' && s.visibility !== 'hidden';
    };
    const overlaps = (a: DOMRect, b: DOMRect) =>
      a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    const top = rectOf('.drv-topstrip');
    const nav = rectOf('[data-testid="drv-turn-guidance"]');
    const minimap = rectOf('[data-drv="minimap"]');
    const cluster = rectOf('.drv-cluster');
    const touchEl = document.querySelector<HTMLElement>('[data-testid="driving-touch-controls"]')!;
    const touch = touchEl.getBoundingClientRect();
    const promptEl = document.querySelector<HTMLElement>('[data-drv="prompt-wrap"]');
    const alertEl = document.querySelector<HTMLElement>('[data-drv="alert"]');
    const onboardingEl = document.querySelector<HTMLElement>('[data-testid="drv-driving-onboarding"]');
    const toastEl = document.querySelector<HTMLElement>('[data-drv="toast"]');
    const visibleAnchors = [
      { name: 'top', r: top, visible: true },
      { name: 'nav', r: nav, visible: true },
      { name: 'minimap', r: minimap, visible: true },
      { name: 'cluster', r: cluster, visible: true },
      { name: 'touch', r: touch, visible: isVisible(touchEl) },
      { name: 'prompt', r: promptEl?.getBoundingClientRect() ?? new DOMRect(), visible: isVisible(promptEl) },
      { name: 'alert', r: alertEl?.getBoundingClientRect() ?? new DOMRect(), visible: isVisible(alertEl) },
      { name: 'onboarding', r: onboardingEl?.getBoundingClientRect() ?? new DOMRect(), visible: isVisible(onboardingEl) },
      { name: 'toast', r: toastEl?.getBoundingClientRect() ?? new DOMRect(), visible: isVisible(toastEl) },
    ].filter((a) => a.visible);
    const collisions: string[] = [];
    for (let i = 0; i < visibleAnchors.length; i += 1) {
      for (let j = i + 1; j < visibleAnchors.length; j += 1) {
        if (overlaps(visibleAnchors[i].r, visibleAnchors[j].r)) {
          collisions.push(`${visibleAnchors[i].name}:${visibleAnchors[j].name}`);
        }
      }
    }
    const centreIntruders = [
      '.drv-topstrip',
      '[data-testid="drv-turn-guidance"]',
      '[data-drv="alert"]',
      '[data-drv="toast"]',
      '.drv-driving-onboarding',
      '[data-drv="prompt-wrap"]',
      '.drv-minimap-wrap',
      '.drv-cluster',
      '.drv-drawer',
    ].filter((selector) => {
      const el = document.querySelector<HTMLElement>(selector);
      if (!isVisible(el)) return false;
      const r = el!.getBoundingClientRect();
      return (
        r.left < window.innerWidth * 0.75 &&
        r.right > window.innerWidth * 0.25 &&
        r.top < window.innerHeight * 0.75 &&
        r.bottom > window.innerHeight * 0.25 &&
        r.width > 100 &&
        r.height > 50
      );
    });
    const navTargetEl = document.querySelector<HTMLElement>('[data-drv="nav-target"]');
    const navTargetRect = navTargetEl?.getBoundingClientRect();
    const navTargetStyle = navTargetEl ? getComputedStyle(navTargetEl) : null;
    const widthChain: Record<string, number> = {};
    let chainEl: HTMLElement | null = navTargetEl;
    while (chainEl && widthChain[chainEl.className || chainEl.tagName] === undefined) {
      widthChain[chainEl.className || chainEl.tagName] = Math.round(chainEl.getBoundingClientRect().width);
      chainEl = chainEl.parentElement;
    }
    const visibleDestinationNodes = [
      '[data-drv="nav-target"]',
      '[data-drv="trip-destination"]',
    ].filter((selector) => isVisible(document.querySelector(selector)));
    const visibleTotalDistanceNodes = [
      '[data-drv="nav-dist"]',
    ].filter((selector) => isVisible(document.querySelector(selector)));
    const visibleManeuverDistanceNodes = [
      '[data-drv="turn-distance"]',
    ].filter((selector) => isVisible(document.querySelector(selector)));
    const visibleLeafCopy = Array.from(
      document.querySelectorAll<HTMLElement>('.driving-hud [data-drv], .driving-hud [data-testid]')
    )
      .filter((el) => el.children.length === 0 && isVisible(el))
      .map((el) => ({
        key: el.dataset.drv ?? el.dataset.testid ?? el.tagName,
        text: (el.textContent ?? '').replace(/\s+/g, ' ').trim(),
      }))
      .filter((entry) => entry.text.length > 0);
    const navTargetText = (navTargetEl?.textContent ?? '').replace(/\s+/g, ' ').trim();
    const navDistText = (document.querySelector<HTMLElement>('[data-drv="nav-dist"]')?.textContent ?? '')
      .replace(/\s+/g, ' ')
      .trim();
    const duplicateVisibleDestinationTextNodes = navTargetText.length > 3
      ? visibleLeafCopy
        .filter((entry) => entry.key !== 'nav-target' && entry.text.includes(navTargetText))
        .map((entry) => entry.key)
      : [];
    const duplicateVisibleTotalDistanceTextNodes = navDistText.length > 0
      ? visibleLeafCopy
        .filter(
          (entry) =>
            entry.key !== 'nav-dist' &&
            entry.key !== 'turn-distance' &&
            entry.text.includes(navDistText)
        )
        .map((entry) => entry.key)
      : [];
    const touchPedals = Array.from(
      document.querySelectorAll<HTMLElement>('[data-testid="driving-touch-controls"] .drv-touch-btn')
    ).filter(isVisible);
    const touchWheelHits = Array.from(
      document.querySelectorAll<HTMLElement>('[data-testid="driving-touch-controls"] .drv-wheel-hit')
    ).filter(isVisible);
    const touchButtons = [...touchPedals, ...touchWheelHits];
    return {
      overflowPx: document.documentElement.scrollWidth - window.innerWidth,
      topHeight: Math.round(top.height),
      topRight: Math.round(top.right),
      navHeight: Math.round(nav.height),
      navBottom: Math.round(nav.bottom),
      navRight: Math.round(nav.right),
      minimapWidth: Math.round(minimap.width),
      clusterBottom: Math.round(cluster.bottom),
      touchBottom: Math.round(touch.bottom),
      enforcementFontPx: parseFloat(
        getComputedStyle(document.querySelector<HTMLElement>('[data-testid="drv-enforcement-status"]')!).fontSize
      ),
      collisions,
      centreIntruders,
      visibleDestinationNodes,
      duplicateVisibleDestinationTextNodes,
      duplicateVisibleTotalDistanceTextNodes,
      navTargetDebug: {
        text: navTargetEl?.textContent ?? null,
        width: navTargetRect?.width ?? null,
        height: navTargetRect?.height ?? null,
        display: navTargetStyle?.display ?? null,
        visibility: navTargetStyle?.visibility ?? null,
        fontSize: navTargetStyle?.fontSize ?? null,
        widthChain,
      },
      visibleTotalDistanceNodes,
      visibleManeuverDistanceNodes,
      coarsePointer: window.matchMedia('(pointer: coarse)').matches,
      visibleContextHint: isVisible(document.querySelector('[data-testid="drv-context-hint"]')),
      visiblePrompt: isVisible(promptEl),
      visibleAlert: isVisible(alertEl),
      onboardingVisible: isVisible(document.querySelector('[data-testid="drv-driving-onboarding"]')),
      touchCount: touchButtons.length,
      touchPedalCount: touchPedals.length,
      touchWheelHitCount: touchWheelHits.length,
      minTouchSize: touchButtons.reduce(
        (min, btn) => Math.min(min, btn.getBoundingClientRect().width, btn.getBoundingClientRect().height),
        Number.POSITIVE_INFINITY
      ),
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
    };
  });
}

function expectRoadFirstDesktop(layout: Awaited<ReturnType<typeof readLayout>>): void {
  expect(layout.overflowPx).toBeLessThanOrEqual(2);
  expect(layout.topHeight).toBeGreaterThan(0);
  expect(layout.topHeight).toBeLessThanOrEqual(64);
  expect(layout.topRight).toBeLessThanOrEqual(layout.innerWidth + 1);
  expect(layout.navHeight).toBeLessThanOrEqual(48);
  expect(layout.navBottom).toBeLessThanOrEqual(layout.innerHeight + 1);
  expect(layout.navRight).toBeLessThanOrEqual(layout.innerWidth + 1);
  expect(layout.clusterBottom).toBeLessThanOrEqual(layout.innerHeight + 1);
  expect(layout.enforcementFontPx).toBeGreaterThanOrEqual(12);
  expect(layout.collisions).toEqual([]);
  expect(layout.centreIntruders).toEqual([]);
  expect(layout.visibleDestinationNodes, JSON.stringify(layout.navTargetDebug)).toEqual(['[data-drv="nav-target"]']);
  expect(layout.visibleTotalDistanceNodes).toEqual(['[data-drv="nav-dist"]']);
  expect(layout.visibleManeuverDistanceNodes).toEqual(['[data-drv="turn-distance"]']);
  expect(
    layout.duplicateVisibleDestinationTextNodes,
    JSON.stringify(layout.navTargetDebug)
  ).toEqual([]);
  expect(layout.duplicateVisibleTotalDistanceTextNodes).toEqual([]);
  expect(layout.visibleContextHint).toBe(false);
}

function expectRoadFirstMobile(layout: Awaited<ReturnType<typeof readLayout>>): void {
  expect(layout.overflowPx).toBeLessThanOrEqual(2);
  expect(8 + layout.topHeight + 4 + layout.navHeight).toBeLessThanOrEqual(100);
  expect(layout.topRight).toBeLessThanOrEqual(layout.innerWidth + 1);
  expect(layout.navRight).toBeLessThanOrEqual(layout.innerWidth + 1);
  expect(layout.minimapWidth).toBeLessThanOrEqual(110);
  expect(layout.clusterBottom).toBeLessThanOrEqual(layout.innerHeight + 1);
  expect(layout.touchBottom).toBeLessThanOrEqual(layout.innerHeight + 1);
  expect(layout.collisions).toEqual([]);
  expect(layout.centreIntruders).toEqual([]);
  expect(layout.visibleDestinationNodes).toEqual(['[data-drv="nav-target"]']);
  expect(layout.visibleTotalDistanceNodes).toEqual(['[data-drv="nav-dist"]']);
  expect(layout.visibleManeuverDistanceNodes).toEqual(['[data-drv="turn-distance"]']);
  expect(layout.duplicateVisibleDestinationTextNodes).toEqual([]);
  expect(layout.duplicateVisibleTotalDistanceTextNodes).toEqual([]);
  expect(layout.enforcementFontPx).toBeGreaterThanOrEqual(12);
  expect(layout.visibleContextHint).toBe(false);
  expect(layout.touchPedalCount, 'two pedal controls (brake + gas)').toBe(2);
  expect(layout.touchWheelHitCount, 'two steering-wheel hit zones (left + right)').toBe(2);
  expect(layout.touchCount, 'four visible interactive touch targets').toBe(4);
  expect(layout.minTouchSize).toBeGreaterThanOrEqual(44);
}

test.describe('KE-UI1 — road-first driving HUD', () => {
  test('road dominates desktop and mobile while every state stays functional', async ({ page }, testInfo) => {
    test.setTimeout(300_000);
    await fs.mkdir(SHOT_DIR, { recursive: true });
    await fs.mkdir(FIRST_SHIFT_SHOT_DIR, { recursive: true });

    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text());
    });
    page.on('pageerror', (error) => pageErrors.push(error.message));

    await page.setViewportSize({ width: 1366, height: 820 });
    await page.goto('/play/', { waitUntil: 'domcontentloaded' });
    await page.evaluate(async () => {
      localStorage.clear();
      sessionStorage.clear();
      await new Promise<void>((resolve) => {
        const request = indexedDB.deleteDatabase('kombi-empire-db');
        request.onsuccess = () => resolve();
        request.onerror = () => resolve();
        request.onblocked = () => resolve();
      });
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(
      () => {
        const app = (window as unknown as { __KOMBI_APP__?: KombiAppHook }).__KOMBI_APP__;
        return Boolean(app?.isReady() && app.isCampaignLaunchOpen());
      },
      { timeout: 45_000 }
    );
    await page.getByTestId('input-company-name').fill('Road First QA');
    await page.getByTestId('origin-mechanic_protege').click();
    await page.getByTestId('cl-slot-slot-1').click();
    await page.getByTestId('btn-start-fresh-campaign').click();
    await page.waitForFunction(
      () => !(window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__.isCampaignLaunchOpen(),
      { timeout: 15_000 }
    );

    // Management transition evidence.
    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: path.join(SHOT_DIR, '12_management_transition_before.png') });
    }

    const enteredDriving = await page.evaluate(() => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__;
      return app.enterDrivingMode();
    });
    expect(enteredDriving).toBe(true);
    await page.waitForFunction(
      () => (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__.isDrivingMode(),
      { timeout: 20_000 }
    );
    const osm = await page.evaluate(() =>
      (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__.ensureDrivingOsmReady()
    );
    expect(osm.osmHydrated).toBe(true);

    // Protected contract: identifiers survive the presentation rewrite.
    for (const testid of PRESERVED_HUD_TESTIDS) {
      await expect(page.locator(`[data-testid="${testid}"]`), `missing HUD testid ${testid}`).toHaveCount(1);
    }
    await expect(page.locator('.drv-keyhints')).toHaveCount(0);
    await expect(page.locator('.drv-nav-card')).toHaveCount(0);
    await expect(page.locator('.drv-top-actions > .drv-icon-btn')).toHaveCount(6);
    for (const testid of [
      'btn-drv-missions',
      'btn-drv-quick-camera',
      'btn-drv-assist',
      'btn-exit-driving',
    ]) {
      const btn = page.getByTestId(testid);
      await expect(btn).toBeVisible();
      expect(await btn.getAttribute('aria-label')).toBeTruthy();
      expect(await btn.getAttribute('title')).toBeTruthy();
    }
    await expect(page.getByTestId('drv-turn-guidance')).toBeVisible();
    await expect(page.getByTestId('drv-enforcement-status')).toBeVisible();
    await expect(page.locator('[data-drv="minimap"]')).toBeVisible();
    await expect(page.locator('[data-drv="speed-val"]')).toBeVisible();
    await assertNoDeveloperCopy(page, 'road-first driving HUD');

    // Campaign is the single first-shift guide. The preserved legacy guide is
    // still available in Free Play and its existing skip/minimize actions work.
    const readGuideFlags = () =>
      page.evaluate(() => {
        const guide = (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__
          .engine.getSnapshot().onboardingGuide;
        return { skipped: guide.skipped, minimized: guide.minimized };
      });
    await expect(page.getByTestId('drv-driving-onboarding')).toBeHidden();
    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: path.join(FIRST_SHIFT_SHOT_DIR, '03_after_driving_primary_guide.png'), animations: 'disabled' });
    }
    await page.evaluate(() =>
      (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__
        .engine.abandonCampaignMission()
    );
    await expect(page.getByTestId('drv-driving-onboarding')).toBeVisible();
    await expect(page.getByTestId('btn-drv-guide-skip')).toHaveAttribute('aria-label', 'Skip driving guide');
    await page.getByTestId('btn-drv-guide-skip').click();
    await expect(page.getByTestId('drv-driving-onboarding')).toBeHidden();
    expect((await readGuideFlags()).skipped).toBe(true);
    await page.getByTestId('btn-drv-assist').click();
    await page.getByTestId('btn-drv-restart-guide').click();
    await page.locator('[data-action="close-drawer"]').click();
    await expect(page.getByTestId('drv-driving-onboarding')).toBeVisible();
    expect((await readGuideFlags()).skipped).toBe(false);
    await page.getByTestId('btn-drv-guide-minimize').click();
    await expect(page.getByTestId('drv-driving-onboarding')).toBeHidden();
    expect((await readGuideFlags()).minimized).toBe(true);
    await page.getByTestId('btn-drv-assist').click();
    await page.getByTestId('btn-drv-restart-guide').click();
    await page.locator('[data-action="close-drawer"]').click();
    await expect(page.getByTestId('drv-driving-onboarding')).toBeVisible();
    expect((await readGuideFlags()).minimized).toBe(false);
    expect(await page.evaluate(() =>
      (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__
        .engine.startCampaignMission('m1_01_first_fare').ok
    )).toBe(true);
    await page.evaluate(() =>
      (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__
        .engine.markOnboardingStep('enter_driving')
    );
    await expect(page.getByTestId('drv-driving-onboarding')).toBeHidden();

    for (const viewport of [
      { width: 1366, height: 820, file: '01_desktop_1366x820.png' },
      { width: 1440, height: 900, file: '02_desktop_1440x900.png' },
    ]) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.waitForTimeout(260);
      expectRoadFirstDesktop(await readLayout(page));
      if (testInfo.project.name === 'chromium') {
        await page.screenshot({ path: path.join(SHOT_DIR, viewport.file) });
      }
    }

    // High-speed state without inventing an enforcement event.
    await setKombiSpeed(page, 108);
    await expect
      .poll(() => page.locator('[data-drv="speed-val"]').textContent().then(Number))
      .toBeGreaterThanOrEqual(100);
    await page.waitForTimeout(180);
    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: path.join(SHOT_DIR, '03_high_speed.png') });
    }

    // Camera states remain reachable from the compact action row.
    for (const mode of ['cockpit', 'chase'] as const) {
      await page.evaluate(
        (camera) =>
          (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__.setDrivingCamera(camera),
        mode
      );
      await page.waitForTimeout(260);
      expectRoadFirstDesktop(await readLayout(page));
      if (testInfo.project.name === 'chromium') {
        await page.screenshot({ path: path.join(SHOT_DIR, mode === 'cockpit' ? '04_cockpit.png' : '05_chase.png') });
      }
    }

    // Passenger pickup: one prompt, one destination, one passenger count.
    const rank = await getPoi(page, 'poi_cbd_rank');
    await placeKombiAt(page, rank);
    await waitForPromptKind(page, 'board_passengers', true);
    await expect(page.locator('[data-drv="prompt-wrap"]')).toBeVisible();
    await expect(page.getByTestId('btn-drv-interact')).toBeVisible();
    await expect(page.getByTestId('btn-drv-interact')).toHaveText(/board/i);
    await expect(page.locator('[data-drv="context-hint"]')).toHaveText('');
    expect((await readLayout(page)).collisions).toEqual([]);
    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: path.join(SHOT_DIR, '06_pickup.png') });
    }
    await page.getByTestId('btn-drv-interact').click();
    await expect(page.getByTestId('drv-passenger-trip')).toBeVisible();
    await expect(page.getByTestId('drv-passenger-trip')).toContainText('Mbare Musika Terminus');
    await expect(page.getByTestId('drv-passenger-trip')).toContainText('on board');
    await expect(page.getByTestId('drv-stop-status')).toContainText('Boarded at');
    const withTrip = await readLayout(page);
    expect(withTrip.visibleDestinationNodes).toEqual(['[data-drv="nav-target"]']);
    expect(withTrip.visibleTotalDistanceNodes).toEqual(['[data-drv="nav-dist"]']);
    expect(withTrip.duplicateVisibleDestinationTextNodes).toEqual([]);
    expect(withTrip.duplicateVisibleTotalDistanceTextNodes).toEqual([]);
    await expect(page.getByTestId('drv-driving-onboarding')).toBeHidden();
    await expect(page.getByTestId('drv-turn-guidance')).toBeVisible();
    await expect(page.getByTestId('drv-passenger-trip')).toContainText('Mbare Musika Terminus');
    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: path.join(FIRST_SHIFT_SHOT_DIR, '04_after_boarding_feedback.png'), animations: 'disabled' });
    }

    // Boarding feedback is retained while the dispatch drawer is open, and the
    // drawer can still be scrolled to its later controls at phone widths.
    await expect(page.locator('[data-drv="toast"]')).toHaveClass(/visible/);
    await page.getByTestId('btn-drv-missions').click();
    const drawerToast = page.locator('[data-drv="toast"]');
    await expect(drawerToast).toHaveClass(/suppressed/);
    const drawerScroll = page.locator('[data-drv="drawer"]');
    for (const viewport of [{ width: 390, height: 844 }, { width: 360, height: 800 }]) {
      await page.setViewportSize(viewport);
      await page.waitForTimeout(180);
      const drawerMetrics = await drawerScroll.evaluate((el) => ({
        scrollHeight: el.scrollHeight,
        clientHeight: el.clientHeight,
      }));
      expect(drawerMetrics.scrollHeight).toBeGreaterThan(drawerMetrics.clientHeight);
      await drawerScroll.evaluate((el) => { el.scrollTop = el.scrollHeight; });
      expect(await drawerScroll.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth))
        .toBeLessThanOrEqual(2);
      const toastCollision = await page.evaluate(() => {
        const toast = document.querySelector<HTMLElement>('[data-drv="toast"]')!;
        const drawer = document.querySelector<HTMLElement>('[data-drv="drawer"]')!;
        const close = document.querySelector<HTMLElement>('[data-drv="drawer"] [data-action="close-drawer"]')!;
        const toastRect = toast.getBoundingClientRect();
        const drawerRect = drawer.getBoundingClientRect();
        const closeRect = close.getBoundingClientRect();
        const intersects = (a: DOMRect, b: DOMRect) =>
          a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
        return {
          visible: toast.classList.contains('visible') && !toast.classList.contains('suppressed'),
          drawer: intersects(toastRect, drawerRect),
          close: intersects(toastRect, closeRect),
        };
      });
      expect(toastCollision.visible && toastCollision.drawer).toBe(false);
      expect(toastCollision.visible && toastCollision.close).toBe(false);
    }
    await page.evaluate(() => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__;
      const session = app.getDrivingSession()!;
      session.physics.x += 90;
      session.physics.z += 90;
    });
    await page.waitForFunction(() => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__;
      return app.getDrivingSession()?.getSummary().nearbyPrompt === null;
    });
    await page.waitForTimeout(3700);
    await page.locator('[data-action="close-drawer"]').click();
    await expect(drawerToast).toHaveClass(/visible/);
    await expect(drawerToast).not.toHaveClass(/suppressed/);
    await page.setViewportSize({ width: 1366, height: 820 });
    await page.waitForTimeout(220);

    // Wrong-stop warning is an edge alert, never a centre card.
    const wrongStop = await getPoi(page, 'poi_southerton_stop');
    await placeKombiAt(page, wrongStop);
    await waitForPromptKind(page, 'wrong_stop', false);
    await expect(page.locator('[data-drv="alert"]')).toBeVisible();
    await expect(page.locator('[data-drv="alert"]')).toContainText('Wrong stop');
    await expect(page.locator('[data-drv="alert-text"]')).toHaveText('Wrong stop');
    await expect(page.locator('[data-drv="alert-detail"]')).toContainText('Mbare Musika Terminus');
    await expect(page.getByTestId('btn-drv-interact')).toBeDisabled();
    expect((await readLayout(page)).centreIntruders).toEqual([]);
    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: path.join(SHOT_DIR, '07_wrong_stop.png') });
    }

    // Speeding caution: one enforcement readout plus one edge alert; toast suppressed.
    // Move away first so the higher-priority wrong-stop alert is not still active.
    await page.evaluate(() => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__;
      const session = app.getDrivingSession()!;
      session.physics.x += 90;
      session.physics.z += 90;
    });
    await page.waitForFunction(
      () => {
        const prompt = (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__
          .getDrivingSession()!
          .getSummary().nearbyPrompt;
        return prompt?.kind !== 'wrong_stop';
      },
      { timeout: 5_000 }
    );
    await setKombiSpeed(page, 150, { observeSpeeding: true });
    // Hold the seeded velocity while the throttled HUD paints the transient
    // warning; this is a presentation harness only and never touches game code.
    await page.evaluate(() => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__;
      const session = app.getDrivingSession()!;
      const speedMs = 150 / 3.6;
      const holdSpeed = () => {
        const heading = session.physics.headingRad;
        session.physics.vx = Math.sin(heading) * speedMs;
        session.physics.vz = Math.cos(heading) * speedMs;
        session.physics.speedMs = speedMs;
        session.physics.speedKmh = 150;
        session.physics.forwardSpeedMs = speedMs;
      };
      (window as unknown as { __keUi1SpeedHold?: number }).__keUi1SpeedHold =
        window.setInterval(holdSpeed, 16);
    });
    await expect(page.getByTestId('drv-enforcement-status')).toContainText('ZRP CAUTION');
    await expect(page.getByTestId('drv-enforcement-status')).toHaveClass(/caution/);
    const speedingDebug = await page.evaluate(() => {
      const session = (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__
        .getDrivingSession()!;
      const summary = session.getSummary();
      return {
        speedKmh: session.physics.speedKmh,
        speedLimitKmh: session.physics.speedLimitKmh,
        wrongWay: session.physics.wrongWay,
        offRoute: summary.guidance.offRoute,
        promptKind: summary.nearbyPrompt?.kind ?? null,
        cautions: summary.speedingCautionsThisSession,
      };
    });
    await expect(
      page.locator('[data-drv="alert"]'),
      JSON.stringify(speedingDebug)
    ).toContainText('Speeding');
    const cautionCount = await page.evaluate(
      () =>
        (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__
          .getDrivingSession()!
          .getSummary().speedingCautionsThisSession
    );
    expect(cautionCount).toBe(1);
    const suppressionState = await page.evaluate(() => {
      const toast = document.querySelector<HTMLElement>('[data-drv="toast"]')!;
      return {
        alertVisible: !document.querySelector<HTMLElement>('[data-drv="alert"]')!.classList.contains('hidden'),
        toastSuppressed: toast.classList.contains('suppressed'),
        toastVisibility: getComputedStyle(toast).visibility,
        notification: (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__
          .getDrivingSession()!
          .getSummary().lastNotification,
      };
    });
    expect(suppressionState.alertVisible).toBe(true);
    expect(suppressionState.notification).toBeTruthy();
    expect(suppressionState.toastSuppressed).toBe(true);
    expect(suppressionState.toastVisibility).toBe('hidden');
    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: path.join(SHOT_DIR, '08_speeding_warning.png') });
    }

    // Notification: release the harness speed hold, then move away so the
    // single toast is not suppressed by the wrong-stop alert.
    await page.evaluate(() => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__;
      const win = window as unknown as { __keUi1SpeedHold?: number };
      if (win.__keUi1SpeedHold !== undefined) {
        window.clearInterval(win.__keUi1SpeedHold);
        win.__keUi1SpeedHold = undefined;
      }
      app.setDrivingTestInput(null);
      const session = app.getDrivingSession()!;
      session.physics.x += 90;
      session.physics.z += 90;
    });
    await setKombiSpeed(page, 20);
    await page.waitForTimeout(220);
    const noticeState = await page.evaluate(() => ({
      toast: document.querySelector<HTMLElement>('[data-drv="toast"]')!.classList.contains('visible'),
      suppressed: document.querySelector<HTMLElement>('[data-drv="toast"]')!.classList.contains('suppressed'),
      alertHidden: document.querySelector<HTMLElement>('[data-drv="alert"]')!.classList.contains('hidden'),
      summary: (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__
        .getDrivingSession()!
        .getSummary().lastNotification,
    }));
    expect(noticeState.summary).toBeTruthy();
    expect(noticeState.toast || noticeState.suppressed).toBe(true);
    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: path.join(SHOT_DIR, '09_notification.png') });
    }

    // Mobile: separate composition, no overflow, accessible touch controls.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(320);
    await expect(page.getByTestId('driving-touch-controls')).toBeVisible();
    await expect(page.getByTestId('drv-passenger-trip')).toBeVisible();
    await expect(page.getByTestId('drv-turn-guidance')).toBeVisible();
    expectRoadFirstMobile(await readLayout(page));
    await assertNoDeveloperCopy(page, 'mobile road-first HUD');
    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: path.join(SHOT_DIR, '10_mobile_390x844.png') });
    }
    await page.setViewportSize({ width: 360, height: 800 });
    await page.waitForTimeout(220);
    const narrowPhoneLayout = await readLayout(page);
    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: path.join(FIRST_SHIFT_SHOT_DIR, '07_driving_hud_360x800.png'), animations: 'disabled' });
    }
    expectRoadFirstMobile(narrowPhoneLayout);
    await expect(page.getByTestId('driving-touch-controls')).toBeVisible();
    await expect(page.getByTestId('btn-drv-quick-camera')).toBeHidden();
    await page.getByTestId('btn-drv-missions').click();
    await expect(page.getByTestId('btn-drv-camera')).toBeVisible();
    await page.locator('[data-action="close-drawer"]').click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth))
      .toBeLessThanOrEqual(2);

    // Correct drop-off keeps the passenger journey contract intact.
    await page.setViewportSize({ width: 1366, height: 820 });
    await page.waitForTimeout(260);
    const destination = await getPoi(page, 'poi_mbare_stop');
    await placeKombiAt(page, destination);
    await waitForPromptKind(page, 'alight_passengers', true);
    await expect(page.getByTestId('btn-drv-interact')).toBeEnabled();
    await expect(page.getByTestId('btn-drv-interact')).toHaveText(/drop off/i);
    await expect(page.getByTestId('drv-stop-status')).toHaveClass(/correct-stop/);
    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: path.join(SHOT_DIR, '11_drop_off.png') });
    }
    await page.getByTestId('btn-drv-interact').click();
    await expect(page.getByTestId('drv-passenger-trip')).toBeHidden();

    // Management transition after driving.
    await page.getByTestId('btn-exit-driving').click();
    await page.waitForFunction(
      () => !(window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__.isDrivingMode(),
      { timeout: 15_000 }
    );
    await expect(page.getByTestId('btn-story-pill-open')).toContainText('FIRST SHIFT COMPLETE');
    await expect(page.getByTestId('btn-story-pill-open')).toContainText('Fare +US$');
    await expect(page.getByTestId('btn-story-pill-open')).toContainText('Mission +US$');
    await expect(page.getByTestId('btn-story-pill-open')).toContainText('Next: M1.2');
    const firstShiftLedger = await page.evaluate(() => {
      const snapshot = (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__
        .engine.getSnapshot();
      const rewardIndex = snapshot.financeLedger.transactions.findIndex(
        (tx) => tx.category === 'progression_reward' && tx.entityId === 'm1_01_first_fare'
      );
      return {
        fare: rewardIndex >= 0
          ? snapshot.financeLedger.transactions.slice(rewardIndex + 1).find((tx) => tx.category === 'fare_revenue')?.amount
          : undefined,
        reward: rewardIndex >= 0 ? snapshot.financeLedger.transactions[rewardIndex].amount : undefined,
        bonusClaimed: snapshot.missionBoard.find((entry) => entry.mission.id === 'm1_01_first_fare')?.optionalBonusClaimed,
        next: snapshot.missionBoard.find((entry) => entry.availability === 'available')?.mission.id,
      };
    });
    expect(firstShiftLedger.fare).toBeGreaterThan(0);
    expect([120, 160]).toContain(firstShiftLedger.reward);
    expect(firstShiftLedger.bonusClaimed).toBe(firstShiftLedger.reward === 160);
    expect(firstShiftLedger.next).toBe('m1_02_clean_run');
    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: path.join(FIRST_SHIFT_SHOT_DIR, '05_after_first_shift_result.png'), animations: 'disabled' });
    }
    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: path.join(SHOT_DIR, '12_management_transition_after.png') });
    }
    await assertNoDeveloperCopy(page, 'post-drive management');

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
