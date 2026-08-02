const { test, expect } = require('@playwright/test');
const fs = require('fs');

const DATA_KEY = 'financial-planner-data';
const LANG_KEY = 'financial-planner-language';

// Deterministic ZERO-GROWTH scenario so the math is exact and additive:
//   labor 20000/mo = 240,000/yr, expenses 10000/mo = 120,000/yr
//   => surplus = 120,000 per year, no compounding (annualReturn = 0).
// Over timeHorizon 3 the projection has 4 rows (2026..2029), each contributing
// 120,000 to the chosen asset => final balance 480,000 (₪480K).
function scenario(flagAssetId) {
  return {
    initialParams: { currentYear: 2026, currentLaborIncome: 20000, laborIncomeGrowth: 0, targetLaborIncome: 5000 },
    calculateFI: false,
    manualFIYear: null,
    timeHorizon: 3,
    currentAge: 40,
    targetFinalBalance: 0,
    salaries: [{ id: 2001, name: 'Job', monthlyIncome: 20000, growthRate: 0, minAge: 0, maxAge: 120 }],
    allowances: [],
    loans: [],
    mortgages: [],
    baseExpenses: [{ id: 1, category: 'Living', monthlyAmount: 10000, growthRate: 0, min: 0, max: 100000 }],
    yearlyExpenseOverrides: {},
    yearlyLaborIncomeOverrides: {},
    assets: [
      { id: 1, name: 'Fund A', balance: 0, initialBalance: 0, annualReturn: 0, taxRate: 0, accessible: true, withdrawalAge: 0, withdrawLimit: null, profit: 0, receivesSurplus: flagAssetId === 1 },
      { id: 2, name: 'Fund B', balance: 0, initialBalance: 0, annualReturn: 0, taxRate: 0, accessible: true, withdrawalAge: 0, withdrawLimit: null, profit: 0, receivesSurplus: flagAssetId === 2 },
    ],
  };
}

async function openWith(page, data) {
  await page.goto('/index.html');
  await page.evaluate(([dk, lk, d]) => {
    localStorage.removeItem(lk);
    localStorage.setItem(dk, JSON.stringify(d));
  }, [DATA_KEY, LANG_KEY, data]);
  await page.reload();
}

// Assumes a view is already active (so the 📥 export button is visible) and the
// format buttons are reachable. Returns the downloaded CSV text.
async function downloadCsv(page) {
  await page.getByRole('button', { name: '📥' }).click();
  await page.getByRole('button', { name: /Excel/ }).click();
  const exportButton = page.getByRole('button', { name: /EXCEL/ });
  await expect(exportButton).toBeEnabled();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    exportButton.click(),
  ]);
  return fs.readFileSync(await download.path(), 'utf8');
}

test('surplus is invested into the chosen asset every year', async ({ page }) => {
  await openWith(page, scenario(1));

  // Wealth grows by the invested surplus: 4 years * 120,000 = 480,000.
  await page.getByRole('button', { name: 'Financial Plan' }).click();
  await expect(page.getByText('₪480K')).toBeVisible();

  // CSV exposes the per-year "Invested" figure (last column, after the FI flag).
  await page.getByRole('button', { name: 'Assets' }).click();
  const csv = await downloadCsv(page);
  expect(csv).toContain('Invested');
  expect((csv.match(/,No,120000\n/g) || []).length).toBe(4); // 4 projection rows
});

test('with no recipient asset, surplus is discarded (unchanged behavior)', async ({ page }) => {
  await openWith(page, scenario(0)); // neither asset flagged

  await page.getByRole('button', { name: 'Assets' }).click();
  const csv = await downloadCsv(page);
  expect(csv).toContain('Invested');                          // column still present
  expect((csv.match(/,No,120000\n/g) || []).length).toBe(0);  // but nothing invested
  expect((csv.match(/,No,0\n/g) || []).length).toBe(4);       // every year invests 0
});

test('a deficit year invests nothing', async ({ page }) => {
  const data = scenario(1);
  data.baseExpenses[0].monthlyAmount = 30000; // 360,000/yr > 240,000 labor => deficit
  await openWith(page, data);

  await page.getByRole('button', { name: 'Assets' }).click();
  const csv = await downloadCsv(page);
  expect((csv.match(/,No,0\n/g) || []).length).toBe(4); // deficit => nothing invested
});

// Saving the surplus grows assets during the accumulation phase, so Financial
// Independence becomes sustainable earlier. This also exercises the FI-finding
// simulation (Pass 1), where the same contribution logic is mirrored.
function fiScenario(flag) {
  return {
    initialParams: { currentYear: 2026, currentLaborIncome: 20000, laborIncomeGrowth: 0, targetLaborIncome: 0 },
    calculateFI: true, manualFIYear: null, timeHorizon: 25, currentAge: 40, targetFinalBalance: 0,
    salaries: [{ id: 2001, name: 'Job', monthlyIncome: 20000, growthRate: 0, minAge: 0, maxAge: 120 }],
    allowances: [], loans: [], mortgages: [],
    baseExpenses: [{ id: 1, category: 'Living', monthlyAmount: 15000, growthRate: 0, min: 0, max: 100000 }],
    yearlyExpenseOverrides: {}, yearlyLaborIncomeOverrides: {},
    assets: [{ id: 1, name: 'Fund A', balance: 100000, initialBalance: 100000, annualReturn: 5, taxRate: 0, accessible: true, withdrawalAge: 0, withdrawLimit: null, profit: 0, receivesSurplus: flag }],
  };
}

async function fiYear(page, data) {
  await openWith(page, data);
  await page.getByRole('button', { name: 'Financial Plan' }).click();
  const text = await page.locator('.text-purple-900').first().textContent();
  return Number(text);
}

test('saving the surplus brings the FI year earlier', async ({ page }) => {
  const withoutSaving = await fiYear(page, fiScenario(false));
  const withSaving = await fiYear(page, fiScenario(true));
  expect(Number.isFinite(withoutSaving)).toBe(true);
  expect(Number.isFinite(withSaving)).toBe(true);
  expect(withSaving).toBeLessThan(withoutSaving); // FI arrives sooner
});

test('the Invested column is translated (comma-free) in the Hebrew CSV', async ({ page }) => {
  await openWith(page, scenario(1));

  // Activate a view in English first, then switch language (the export button
  // stays visible), matching the existing i18n-export flow.
  await page.getByRole('button', { name: 'Assets' }).click();
  await page.getByTestId('lang-toggle').click();
  const csv = await downloadCsv(page);
  expect(csv).toContain('הושקע'); // Hebrew for "Invested"

  // The Hebrew header value must be comma-free (comma is the CSV delimiter):
  // the projection header row should split into exactly 9 columns, with the
  // new "Invested" column as the last one.
  const header = csv.split('\n').find(line => line.startsWith('שנה,'));
  expect(header).toBeDefined();
  const cols = header.split(',');
  expect(cols).toHaveLength(9);
  expect(cols[cols.length - 1]).toBe('הושקע');
});
