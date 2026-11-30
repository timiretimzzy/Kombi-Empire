import { expect, test } from '@playwright/test';

const SHOTS_DIR = 'docs/reports/screenshots/ke-d5';

test.describe('KE-D5 Finance, Ledger, Loans & Multi-Slot Save/Load Verification', () => {
  test('borrows loan, checks ledger, pays off early, saves/loads slot-1 & stays <120 DC', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/play/');
    await page.waitForFunction(() => window.__KOMBI_APP__?.isReady() === true, {
      timeout: 25000,
    });
    await page.waitForTimeout(600);

    // 1. Open Cashflow / Finance drawer -> P&L Overview
    await page.getByTestId('nav-finance').click();
    await expect(page.getByTestId('finance-overview-grid')).toBeVisible();
    await page.screenshot({ path: `${SHOTS_DIR}/01_desktop_finance_overview.png` });

    // 2. Loans sub-tab -> borrow Mbare Working Capital Note (+$2,500)
    await page.getByTestId('fin-subtab-loans').click();
    await expect(page.getByTestId('loan-offers-list')).toBeVisible();
    const cashBefore = await page.evaluate(
      () => window.__KOMBI_APP__!.engine.getCompany().finances.cash
    );
    await page.getByTestId('btn-take-loan-micro_working_capital').click();
    await page.waitForTimeout(250);
    await expect(page.getByTestId('active-loans-list')).toBeVisible();
    const cashAfterLoan = await page.evaluate(
      () => window.__KOMBI_APP__!.engine.getCompany().finances.cash
    );
    expect(cashAfterLoan).toBeGreaterThan(cashBefore + 2400);
    await page.screenshot({ path: `${SHOTS_DIR}/02_desktop_finance_loans.png` });

    // 3. Ledger sub-tab -> verify loan credit transaction is recorded
    await page.getByTestId('fin-subtab-ledger').click();
    await expect(page.getByTestId('finance-ledger-list')).toBeVisible();
    await page.screenshot({ path: `${SHOTS_DIR}/03_desktop_finance_ledger.png` });

    // 4. Saves sub-tab -> save to slot-1, modify state, then load slot-1 back!
    await page.getByTestId('fin-subtab-saves').click();
    await expect(page.getByTestId('save-slots-list')).toBeVisible();
    await page.getByTestId('btn-save-slot-slot-1').click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SHOTS_DIR}/04_desktop_finance_saves.png` });

    // Pay off loan early, then load slot-1 to verify multi-slot restore restores the active loan
    await page.getByTestId('fin-subtab-loans').click();
    await page.locator('[data-payoff-loan]').first().click();
    await page.waitForTimeout(200);
    const debtAfterPayoff = await page.evaluate(
      () => window.__KOMBI_APP__!.engine.getSnapshot().creditSummary.totalDebt
    );
    expect(debtAfterPayoff).toBe(0);

    await page.getByTestId('fin-subtab-saves').click();
    await page.getByTestId('btn-load-slot-slot-1').click();
    await page.waitForTimeout(300);
    const restoredDebt = await page.evaluate(
      () => window.__KOMBI_APP__!.engine.getSnapshot().creditSummary.totalDebt
    );
    expect(restoredDebt).toBeGreaterThan(2000);

    // Verify ledger reconciliation & < 120 steady draw calls
    const reconValid = await page.evaluate(
      () => window.__KOMBI_APP__!.engine.verifyLedgerReconciliation().valid
    );
    expect(reconValid).toBe(true);
    const steadyDc = await page.evaluate(
      () => window.__KOMBI_PERF__?.steadyDrawCalls ?? 999
    );
    expect(steadyDc).toBeLessThan(120);
    expect(errors).toEqual([]);
  });

  test('verifies mobile 390x844 and 360x800 Finance/Loans UI with zero horizontal overflow', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    for (const vp of [
      { width: 390, height: 844, name: '05_mobile_390_finance_loans.png' },
      { width: 360, height: 800, name: '06_mobile_360_finance_loans.png' },
    ]) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/play/');
      await page.waitForFunction(() => window.__KOMBI_APP__?.isReady() === true, {
        timeout: 25000,
      });
      await page.waitForTimeout(450);

      await page.getByTestId('nav-finance').click();
      await page.getByTestId('fin-subtab-loans').click();
      await expect(page.getByTestId('loan-offers-list')).toBeVisible();

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1
      );
      expect(overflow).toBe(false);
      await page.screenshot({ path: `${SHOTS_DIR}/${vp.name}` });
    }
    expect(errors).toEqual([]);
  });
});
