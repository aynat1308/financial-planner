const { test, expect } = require('@playwright/test');

const DATA_KEY = 'financial-planner-data';
const LANG_KEY = 'financial-planner-language';

// Base FI scenario. `currentLaborIncome` is left at the frozen seed default (20,000)
// on purpose: before the fix Pass 1 reads THAT and ignores salaries[], so varying
// salaries has no effect on the FI year. After the fix Pass 1 reads salaries[].
// Expenses (180k/yr) sit between the low and high salary so a low salary forces
// pre-FI withdrawals (depleting assets) while a high salary preserves them.
function base(salaries) {
  return {
    initialParams: { currentYear: 2026, currentLaborIncome: 20000, laborIncomeGrowth: 0, targetLaborIncome: 0 },
    calculateFI: true, manualFIYear: null, timeHorizon: 30, currentAge: 40, targetFinalBalance: 0,
    salaries,
    allowances: [{ id: 1001, name: 'Pension', monthlyIncome: 8000, taxRate: 15, minAge: 67, maxAge: 120 }],
    loans: [], mortgages: [],
    baseExpenses: [{ id: 1, category: 'Living', monthlyAmount: 15000, growthRate: 0, min: 0, max: 100000 }],
    yearlyExpenseOverrides: {}, yearlyLaborIncomeOverrides: {},
    assets: [{ id: 1, name: 'Fund A', balance: 200000, initialBalance: 200000, annualReturn: 5, taxRate: 0, accessible: true, withdrawalAge: 0, withdrawLimit: null, profit: 0, receivesSurplus: false }],
  };
}

const salary = (over) => ({ id: 2001, name: 'Job', monthlyIncome: 20000, growthRate: 0, minAge: 0, maxAge: 120, ...over });

// Rank an FI-year tile: an earlier finite year is better; "Not reached" ranks worst.
async function fiRank(page, data) {
  await page.goto('/index.html');
  await page.evaluate(([dk, lk, d]) => {
    localStorage.removeItem(lk);
    localStorage.setItem(dk, JSON.stringify(d));
  }, [DATA_KEY, LANG_KEY, data]);
  await page.reload();
  await page.getByRole('button', { name: 'Financial Plan' }).click();
  const text = (await page.locator('.text-purple-900').first().textContent()).trim();
  const n = Number(text);
  return Number.isFinite(n) ? n : Infinity;
}

test('FI year responds to the Salaries table (not the frozen scalar)', async ({ page }) => {
  const low = await fiRank(page, base([salary({ monthlyIncome: 10000 })]));
  const high = await fiRank(page, base([salary({ monthlyIncome: 40000 })]));
  // A higher salary preserves assets during accumulation => FI sooner (or reachable
  // when the low salary can't). Before the fix both read the frozen 20,000 scalar,
  // so the two are identical and this ordering can't hold.
  expect(Number.isFinite(high)).toBe(true);
  expect(high).toBeLessThan(low);
});

test('FI year respects a salary max-age (income stops as configured)', async ({ page }) => {
  const stopsEarly = await fiRank(page, base([salary({ monthlyIncome: 40000, maxAge: 50 })]));
  const continues = await fiRank(page, base([salary({ monthlyIncome: 40000, maxAge: 120 })]));
  // A salary that ends at 50 leaves a long unfunded stretch => FI later or unreached.
  // Before the fix Pass 1 ignores maxAge, so the two are identical.
  expect(Number.isFinite(continues)).toBe(true);
  expect(stopsEarly).toBeGreaterThan(continues);
});
