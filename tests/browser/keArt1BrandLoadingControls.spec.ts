import { expect, test } from '@playwright/test';
import { join } from 'node:path';

test.describe('KE-ART1 identity, loading, and touch controls', () => {
  test('continues game boot when the optional loading vehicle asset is unavailable', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'Failure-path check runs once on Chromium.');

    const warnings: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'warning') warnings.push(message.text());
    });
    page.on('pageerror', (error) => pageErrors.push(error.message));
    await page.route('**/assets/models/vehicles/ke-art1-loading-kombi.glb', (route) =>
      route.fulfill({
        status: 404,
        contentType: 'text/plain',
        body: 'Test-only missing optional model',
      })
    );

    await page.goto('/play/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.__KOMBI_APP__?.isReady()), {
      timeout: 45_000,
    });
    await expect(page.locator('#loading-overlay')).toHaveClass(/done/, { timeout: 15_000 });
    await expect(page.getByTestId('loading-progress')).toHaveAttribute(
      'data-preview-disposed',
      'true'
    );
    expect(warnings.join('\n')).toContain('Loading vehicle preview unavailable');
    expect(pageErrors).toEqual([]);
  });

  test('aborts a stalled optional loading vehicle request after the grace period', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'Failure-path check runs once on Chromium.');
    test.setTimeout(90_000);

    const warnings: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'warning') warnings.push(message.text());
    });
    page.on('pageerror', (error) => pageErrors.push(error.message));
    let releaseModelRequest!: () => void;
    let markModelRequestStarted!: () => void;
    const modelRequestGate = new Promise<void>((resolve) => {
      releaseModelRequest = resolve;
    });
    const modelRequestStarted = new Promise<void>((resolve) => {
      markModelRequestStarted = resolve;
    });
    const modelRequestFailed = page.waitForEvent(
      'requestfailed',
      (request) => request.url().includes('ke-art1-loading-kombi.glb')
    );
    await page.route('**/assets/models/vehicles/ke-art1-loading-kombi.glb', async (route) => {
      markModelRequestStarted();
      await modelRequestGate;
      if (route.request().failure()) return;
      await route.fulfill({
        path: join(process.cwd(), 'dist/assets/models/vehicles/ke-art1-loading-kombi.glb'),
      });
    });

    await page.goto('/play/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.__KOMBI_APP__?.isReady()), {
      timeout: 45_000,
    });
    await modelRequestStarted;
    await expect(page.locator('#loading-overlay')).toHaveClass(/done/, { timeout: 15_000 });
    expect(warnings.join('\n')).toContain('Loading vehicle preview did not finish in time');
    expect(pageErrors).toEqual([]);
    const failedRequest = await modelRequestFailed;
    expect(failedRequest.failure()?.errorText).toMatch(/abort/i);
    releaseModelRequest();
    await expect.poll(
      () =>
        page
          .getByTestId('loading-progress')
          .getAttribute('data-preview-request-aborted'),
      { timeout: 15_000 }
    ).toBe('true');
  });

  test('disposes the preview model when a response wins the abort race', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'Failure-path check runs once on Chromium.');
    test.setTimeout(90_000);
    await page.addInitScript(() => {
      Object.defineProperty(AbortSignal, 'any', { configurable: true, value: undefined });
    });

    let releaseModelRequest!: () => void;
    let markModelRequestStarted!: () => void;
    const modelRequestGate = new Promise<void>((resolve) => {
      releaseModelRequest = resolve;
    });
    const modelRequestStarted = new Promise<void>((resolve) => {
      markModelRequestStarted = resolve;
    });
    await page.route('**/assets/models/vehicles/ke-art1-loading-kombi.glb', async (route) => {
      markModelRequestStarted();
      await modelRequestGate;
      await route.fulfill({
        path: join(process.cwd(), 'dist/assets/models/vehicles/ke-art1-loading-kombi.glb'),
      });
    });

    await page.goto('/play/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.__KOMBI_APP__?.isReady()), {
      timeout: 45_000,
    });
    await modelRequestStarted;
    await expect(page.locator('#loading-overlay')).toHaveClass(/done/, { timeout: 15_000 });
    const modelResponsePromise = page.waitForResponse(
      (response) =>
        response.url().includes('ke-art1-loading-kombi.glb') && response.status() === 200,
      { timeout: 15_000 }
    );
    releaseModelRequest();
    await modelResponsePromise;
    await expect(page.getByTestId('loading-progress')).toHaveAttribute(
      'data-late-model-disposed',
      'true',
      { timeout: 15_000 }
    );
  });

  test('renders branded loading, management, and driving views without SVG', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'Evidence capture runs once on Chromium.');
    test.setTimeout(120_000);

    const localOrigin = new URL(
      testInfo.project.use.baseURL ?? 'http://127.0.0.1:4173'
    ).origin;
    const browserEvidence = {
      pageErrors: [] as string[],
      consoleErrors: [] as string[],
      failedRequests: [] as string[],
      non200LocalAssets: [] as string[],
    };
    page.on('pageerror', (error) => browserEvidence.pageErrors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') browserEvidence.consoleErrors.push(message.text());
    });
    page.on('requestfailed', (request) => {
      browserEvidence.failedRequests.push(
        `${request.method()} ${request.url()}: ${request.failure()?.errorText ?? 'unknown failure'}`
      );
    });
    page.on('response', (response) => {
      const request = response.request();
      if (
        new URL(response.url()).origin === localOrigin &&
        request.resourceType() !== 'document' &&
        response.status() !== 200
      ) {
        browserEvidence.non200LocalAssets.push(
          `${request.resourceType()} ${response.status()} ${response.url()}`
        );
      }
    });
    const expectNoHorizontalOverflow = async () => {
      const dimensions = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(
        dimensions.scrollWidth,
        `Document width ${dimensions.scrollWidth}px exceeds viewport ${dimensions.innerWidth}px`
      ).toBeLessThanOrEqual(dimensions.innerWidth);
    };

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('[data-ke-brand]').first()).toBeVisible();
    await expect(page.locator('[data-ke-brand]').first()).toHaveAttribute(
      'data-brand-ready',
      'true'
    );
    const requestedFonts = await page.evaluate(async () => {
      await document.fonts.ready;
      const fontSpecs = ['16px "Bungee"', '16px "Inter"', '16px "IBM Plex Mono"'];
      const loadedFaces = await Promise.all(fontSpecs.map((font) => document.fonts.load(font)));
      return Object.fromEntries(
        fontSpecs.map((font, index) => [
          font,
          { checked: document.fonts.check(font), loadedFaceCount: loadedFaces[index].length },
        ])
      );
    });
    for (const [font, evidence] of Object.entries(requestedFonts)) {
      expect(evidence.checked, `${font} must pass document.fonts.check`).toBe(true);
      expect(evidence.loadedFaceCount, `${font} must resolve to a loaded face`).toBeGreaterThan(0);
    }
    console.log(`[KE-ART1] Font load evidence: ${JSON.stringify(requestedFonts)}`);
    await expectNoHorizontalOverflow();
    expect(await page.locator('svg').count()).toBe(0);

    let releaseDelayedAsset!: () => void;
    const delayedAssetGate = new Promise<void>((resolve) => {
      releaseDelayedAsset = resolve;
    });
    await page.route('**/assets/models/vehicles/hiace_old_h100.glb', async (route) => {
      await delayedAssetGate;
      await route.continue();
    });
    await page.goto('/play/', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('loading-progress')).toBeVisible();
    await page.waitForFunction(
      () => document.querySelector<HTMLElement>('[data-testid="loading-progress"]')?.dataset.modelReady === 'true',
      { timeout: 45_000 }
    );
    await expect(page.getByTestId('loading-progress')).toHaveAttribute('data-preview-disposed', 'false');
    await expect(page.getByTestId('loading-kombi-preview')).toBeVisible();
    await expect(page.getByTestId('loading-kombi-preview')).toHaveAttribute(
      'data-renderer-mode',
      'shared-game-renderer'
    );
    expect(await page.getByTestId('loading-kombi-preview').evaluate((canvas: HTMLCanvasElement) =>
      Boolean(canvas.getContext('2d'))
    )).toBe(true);
    await page.waitForFunction(() => {
      const track = document.querySelector<HTMLElement>('[data-testid="loading-progress"]');
      const preview = document.querySelector<HTMLCanvasElement>('[data-testid="loading-kombi-preview"]');
      return track && preview &&
        Math.abs(Number(preview.dataset.loadingProgress) - Number(track.getAttribute('aria-valuenow'))) < 0.2;
    }, { timeout: 5000 });
    const loadingProgress = Number(await page.getByTestId('loading-progress').getAttribute('aria-valuenow'));
    expect(loadingProgress).toBeGreaterThan(0);
    expect(loadingProgress).toBeLessThan(100);
    const loadingBounds = await page.evaluate(() => {
      const track = document.querySelector<HTMLElement>('[data-testid="loading-progress"]')!;
      const preview = document.querySelector<HTMLCanvasElement>('[data-testid="loading-kombi-preview"]')!;
      const trackBounds = track.getBoundingClientRect();
      const previewBounds = preview.getBoundingClientRect();
      const progress = Number(preview.dataset.loadingProgress);
      const car = {
        left: previewBounds.left + Number(preview.dataset.carLeftPx),
        right: previewBounds.left + Number(preview.dataset.carRightPx),
        top: previewBounds.top + Number(preview.dataset.carTopPx),
        bottom: previewBounds.top + Number(preview.dataset.carBottomPx),
      };
      const carCenterX = (car.left + car.right) / 2;
      const expectedCenter =
        trackBounds.left +
        (car.right - car.left) / 2 +
        (trackBounds.width - (car.right - car.left)) * progress / 100;
      return {
        track: {
          left: trackBounds.left, right: trackBounds.right,
          top: trackBounds.top, bottom: trackBounds.bottom, width: trackBounds.width,
        },
        car: { ...car, width: car.right - car.left, centerX: carCenterX },
        progress,
        centerError: Math.abs(carCenterX - expectedCenter),
        overlayContainsPreview: Boolean(preview.closest('#loading-overlay')),
      };
    });
    expect(loadingBounds.overlayContainsPreview).toBe(true);
    expect(loadingBounds.car.width).toBeLessThan(loadingBounds.track.width * 0.25);
    expect(loadingBounds.car.left).toBeGreaterThanOrEqual(loadingBounds.track.left - 1);
    expect(loadingBounds.car.right).toBeLessThanOrEqual(loadingBounds.track.right + 1);
    expect(loadingBounds.centerError).toBeLessThan(2);
    expect(loadingBounds.progress).toBeGreaterThan(0);
    expect(loadingBounds.progress).toBeLessThan(100);
    console.log(`[KE-ART1] Loading rail measurement: ${JSON.stringify(loadingBounds)}`);
    await page.screenshot({ path: testInfo.outputPath('02-loading-kombi.png') });
    releaseDelayedAsset();
    await page.waitForFunction((previous) => {
      const track = document.querySelector<HTMLElement>('[data-testid="loading-progress"]');
      const preview = document.querySelector<HTMLCanvasElement>('[data-testid="loading-kombi-preview"]');
      return track && preview &&
        Number(track.getAttribute('aria-valuenow')) > previous &&
        Number(preview.dataset.loadingProgress) > previous;
    }, loadingProgress, { timeout: 15_000 });
    const laterLoadingPosition = await page.evaluate(() => {
      const track = document.querySelector<HTMLElement>('[data-testid="loading-progress"]')!;
      const preview = document.querySelector<HTMLCanvasElement>('[data-testid="loading-kombi-preview"]')!;
      const rail = track.getBoundingClientRect();
      const previewBounds = preview.getBoundingClientRect();
      const carLeft = previewBounds.left + Number(preview.dataset.carLeftPx);
      const carRight = previewBounds.left + Number(preview.dataset.carRightPx);
      const carWidth = carRight - carLeft;
      const currentProgress = Number(preview.dataset.loadingProgress);
      return {
        progress: Number(track.getAttribute('aria-valuenow')),
        positionProgress: currentProgress,
        centerX: (carLeft + carRight) / 2,
        expectedCenterX:
          rail.left + carWidth / 2 + (rail.width - carWidth) * currentProgress / 100,
      };
    });
    expect(laterLoadingPosition.progress).toBeGreaterThan(loadingProgress);
    expect(laterLoadingPosition.centerX).toBeGreaterThan(loadingBounds.car.centerX);
    expect(Math.abs(laterLoadingPosition.centerX - laterLoadingPosition.expectedCenterX)).toBeLessThan(2);
    console.log(`[KE-ART1] Loading progress moved: ${loadingProgress}% -> ${laterLoadingPosition.progress}%; ${JSON.stringify(laterLoadingPosition)}`);

    await page.waitForFunction(
      () =>
        Boolean(window.__KOMBI_APP__?.isReady()) &&
        document.querySelector<HTMLElement>('#loading-overlay')?.classList.contains('done') === true,
      { timeout: 45_000 }
    );
    await expect(page.getByTestId('loading-progress')).toHaveAttribute('data-preview-disposed', 'true');
    await expect(page.getByTestId('loading-kombi-preview')).toHaveCount(0);
    expect(
      await page.evaluate(() => window.__KOMBI_APP__?.threeScene.renderer.getContext().isContextLost())
    ).toBe(false);
    const startFresh = page.getByTestId('btn-start-fresh-campaign');
    if (await startFresh.isVisible()) await startFresh.click();
    await expect(page.getByTestId('hud-cash')).toBeVisible({ timeout: 20_000 });
    await expectNoHorizontalOverflow();
    expect(await page.locator('svg').count()).toBe(0);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(300);
    await expectNoHorizontalOverflow();
    await page.evaluate(() => window.__KOMBI_APP__?.engine.restartOnboardingGuide());
    await page.waitForTimeout(300);
    const coachmarkBounds = await page.evaluate(() => {
      const coachmark = document.querySelector<HTMLElement>('[data-testid="hud-onboarding-strip"]')!;
      const nav = document.querySelector<HTMLElement>('.hud-nav-rail')!;
      const coach = coachmark.getBoundingClientRect();
      const tabs = nav.getBoundingClientRect();
      return {
        coach: {
          left: coach.left, right: coach.right,
          top: coach.top, bottom: coach.bottom,
          width: coach.width, height: coach.height,
        },
        nav: {
          left: tabs.left, right: tabs.right,
          top: tabs.top, bottom: tabs.bottom,
          width: tabs.width, height: tabs.height,
        },
        overlap: coach.bottom > tabs.top && coach.top < tabs.bottom,
        visible: getComputedStyle(coachmark).display !== 'none',
      };
    });
    expect(coachmarkBounds.visible).toBe(true);
    expect(coachmarkBounds.overlap).toBe(false);
    await expect(page.getByRole('button', { name: 'Fleet', exact: true })).toBeVisible();
    console.log(`[KE-ART1] Mobile coachmark/navigation bounds: ${JSON.stringify(coachmarkBounds)}`);
    await page.screenshot({ path: testInfo.outputPath('04-management-mobile.png') });
    await page.getByRole('button', { name: 'Fleet', exact: true }).click();
    await page.getByRole('button', { name: 'City', exact: true }).click();
    await page.getByTestId('btn-drive-top').click();
    await expect(page.locator('.driving-hud')).toBeVisible({ timeout: 20_000 });
    const controls = page.getByTestId('driving-touch-controls');
    await expect(controls).toBeVisible();
    await expectNoHorizontalOverflow();
    await expect(page.getByTestId('touch-steering-wheel')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Steer left' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Steer right' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Brake or reverse' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Accelerate' })).toBeVisible();
    await page.getByRole('button', { name: 'Steer left' }).dispatchEvent('pointerdown', {
      pointerId: 1,
      pointerType: 'touch',
      isPrimary: true,
      clientX: 35,
      clientY: 40,
    });
    await expect(page.getByTestId('touch-steering-wheel')).toHaveCSS(
      '--wheel-turn',
      '-32deg'
    );
    await page.getByRole('button', { name: 'Steer left' }).dispatchEvent('pointerup', {
      pointerId: 1,
      pointerType: 'touch',
      isPrimary: true,
      clientX: 35,
      clientY: 40,
    });

    const accelerator = page.getByRole('button', { name: 'Accelerate' });
    await accelerator.dispatchEvent('pointerdown', {
      pointerId: 2,
      pointerType: 'touch',
      isPrimary: true,
      clientX: 350,
      clientY: 760,
    });
    await expect(accelerator).toHaveClass(/pressed/);
    await accelerator.dispatchEvent('pointerup', {
      pointerId: 2,
      pointerType: 'touch',
      isPrimary: true,
      clientX: 350,
      clientY: 760,
    });
    await expect(accelerator).not.toHaveClass(/pressed/);

    await page.setViewportSize({ width: 1440, height: 900 });
    await expectNoHorizontalOverflow();
    expect(await page.locator('svg').count()).toBe(0);
    console.log(`[KE-ART1] Browser diagnostics: ${JSON.stringify(browserEvidence)}`);
    expect(browserEvidence.pageErrors, 'Uncaught page errors').toEqual([]);
    expect(browserEvidence.consoleErrors, 'Console errors').toEqual([]);
    expect(browserEvidence.failedRequests, 'Failed network requests').toEqual([]);
    expect(browserEvidence.non200LocalAssets, 'Non-200 same-origin assets').toEqual([]);
  });
});
