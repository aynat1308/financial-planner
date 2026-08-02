const { test, expect } = require('@playwright/test');
const fs = require('fs');

const DATA_KEY = 'financial-planner-data';
const LANG_KEY = 'financial-planner-language';

// Deterministic zero-growth scenario with NO surplus recipient, so every asset
// balance stays put and the projection numbers are exact:
//   labor 20000/mo = 240,000/yr, expenses 10000/mo = 120,000/yr, no withdrawals
//   (FI off), asset balance flat at 100,000 => totalWealth 100,000 every year.
const scenario = {
  initialParams: { currentYear: 2026, currentLaborIncome: 20000, laborIncomeGrowth: 0, targetLaborIncome: 5000 },
  calculateFI: false, manualFIYear: null, timeHorizon: 1, currentAge: 40, targetFinalBalance: 0,
  salaries: [{ id: 2001, name: 'Job', monthlyIncome: 20000, growthRate: 0, minAge: 0, maxAge: 120 }],
  allowances: [], loans: [], mortgages: [],
  baseExpenses: [{ id: 1, category: 'Living', monthlyAmount: 10000, growthRate: 0, min: 0, max: 100000 }],
  yearlyExpenseOverrides: {}, yearlyLaborIncomeOverrides: {},
  assets: [{ id: 1, name: 'Fund A', balance: 100000, initialBalance: 100000, annualReturn: 0, taxRate: 0, accessible: true, withdrawalAge: 0, withdrawLimit: null, profit: 0, receivesSurplus: false }],
};

async function downloadCsv(page) {
  await page.goto('/index.html');
  await page.evaluate(([dk, lk, d]) => {
    localStorage.removeItem(lk);
    localStorage.setItem(dk, JSON.stringify(d));
  }, [DATA_KEY, LANG_KEY, scenario]);
  await page.reload();
  await page.getByRole('button', { name: 'Assets' }).click();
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

test('projection CSV columns export real numbers, not NaN', async ({ page }) => {
  const csv = await downloadCsv(page);

  // Isolate the PROJECTION section (everything after its marker).
  const projection = csv.slice(csv.indexOf('=== PROJECTION ==='));
  expect(projection).not.toContain('NaN');

  // Columns: Year,Age,TotalAssets,TotalIncome,TotalExpenses,Withdrawals,EndBalance,ReachedFI,Invested
  expect(projection).toContain('2026,40,100000,240000,120000,0,100000,No,0');
  expect(projection).toContain('2027,41,100000,240000,120000,0,100000,No,0');
});
