const { test, expect } = require('@playwright/test');

const LANG_KEY = 'financial-planner-language';
const DATA_KEY = 'financial-planner-data';

// Open a view from a clean slate (fresh seed data, English default).
async function openFresh(page, viewName) {
  await page.goto('/index.html');
  await page.evaluate((k) => localStorage.removeItem(k), LANG_KEY);
  await page.reload();
  await page.getByRole('button', { name: viewName }).click();
}

async function toHebrew(page) {
  await page.getByTestId('lang-toggle').click();
}

// Seed stored data (simulating a returning user) then load the app.
async function openWithData(page, data, viewName) {
  await page.goto('/index.html');
  await page.evaluate(([dk, lk, d]) => {
    localStorage.removeItem(lk);
    localStorage.setItem(dk, JSON.stringify(d));
  }, [DATA_KEY, LANG_KEY, data]);
  await page.reload();
  await page.getByRole('button', { name: viewName }).click();
}

const fullAsset = (over) => ({
  id: 1, name: 'X', balance: 100000, initialBalance: 100000, annualReturn: 7,
  taxRate: 0, accessible: true, withdrawalAge: 0, withdrawLimit: null, profit: 100000, ...over,
});

test('fresh seed asset name localizes to Hebrew and back', async ({ page }) => {
  await openFresh(page, 'Assets');
  await expect(page.getByText('Hishtalmut').first()).toBeVisible();          // English seed
  await toHebrew(page);
  await expect(page.getByText('קרן השתלמות').first()).toBeVisible();          // Hebrew seed
  await page.getByTestId('lang-toggle').click();                     // back to English
  await expect(page.getByText('Hishtalmut').first()).toBeVisible();
});

test('fresh seed allowance name localizes to Hebrew', async ({ page }) => {
  await openFresh(page, 'Incomes');
  await expect(page.getByText('Pension')).toBeVisible();
  await toHebrew(page);
  await expect(page.getByText('פנסיה')).toBeVisible();
});

test('migration backfills nameKey on a seed-named stored asset so it localizes', async ({ page }) => {
  // Returning user whose stored asset is the default 'Hishtalmut' but has no nameKey yet.
  await openWithData(page, { assets: [fullAsset({ name: 'Hishtalmut' })] }, 'Assets');
  await expect(page.getByText('Hishtalmut').first()).toBeVisible();
  await toHebrew(page);
  await expect(page.getByText('קרן השתלמות').first()).toBeVisible();
});

test('a user-named asset is never translated (no nameKey backfill)', async ({ page }) => {
  await openWithData(page, { assets: [fullAsset({ name: 'MyCustomFund' })] }, 'Assets');
  await expect(page.getByText('MyCustomFund').first()).toBeVisible();
  await toHebrew(page);
  await expect(page.getByText('MyCustomFund').first()).toBeVisible();        // verbatim, unchanged
  await expect(page.getByText('קרן השתלמות')).toHaveCount(0);        // not localized
});

test('renaming a seed asset clears its nameKey so it stays verbatim', async ({ page }) => {
  await openFresh(page, 'Assets');
  await page.getByText('Hishtalmut').first().click();                // enter edit mode
  await page.locator('input[class*="border-purple-500"]').fill('MyFund');
  await page.keyboard.press('Enter');
  await expect(page.getByText('MyFund').first()).toBeVisible();
  await toHebrew(page);
  await expect(page.getByText('MyFund').first()).toBeVisible();      // typed name kept
  await expect(page.getByText('קרן השתלמות')).toHaveCount(0);        // no longer a localized seed
});
