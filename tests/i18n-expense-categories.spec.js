const { test, expect } = require('@playwright/test');

const LANG_KEY = 'financial-planner-language';
const DATA_KEY = 'financial-planner-data';

async function openFresh(page, viewName) {
  await page.goto('/index.html');
  await page.evaluate((k) => localStorage.removeItem(k), LANG_KEY);
  await page.reload();
  await page.getByRole('button', { name: viewName }).click();
}

async function toHebrew(page) {
  await page.getByTestId('lang-toggle').click();
}

async function openWithData(page, data, viewName) {
  await page.goto('/index.html');
  await page.evaluate(([dk, lk, d]) => {
    localStorage.removeItem(lk);
    localStorage.setItem(dk, JSON.stringify(d));
  }, [DATA_KEY, LANG_KEY, data]);
  await page.reload();
  await page.getByRole('button', { name: viewName }).click();
}

const expenseItem = (over) => ({
  id: 1, category: 'X', monthlyAmount: 1000, growthRate: 0, min: 0, max: 10000, ...over,
});

test('fresh seed expense category localizes to Hebrew and back', async ({ page }) => {
  await openFresh(page, 'Expenses');
  await expect(page.getByText('Housing')).toBeVisible();          // English seed
  await toHebrew(page);
  await expect(page.getByText('דיור')).toBeVisible();             // Hebrew seed
  await page.getByTestId('lang-toggle').click();                  // back to English
  await expect(page.getByText('Housing')).toBeVisible();
});

test('migration backfills nameKey on a seed-named stored category', async ({ page }) => {
  await openWithData(page, { baseExpenses: [expenseItem({ category: 'Housing' })] }, 'Expenses');
  await expect(page.getByText('Housing')).toBeVisible();
  await toHebrew(page);
  await expect(page.getByText('דיור')).toBeVisible();
});

test('a user-named category is never translated', async ({ page }) => {
  await openWithData(page, { baseExpenses: [expenseItem({ category: 'MyCategory' })] }, 'Expenses');
  await expect(page.getByText('MyCategory')).toBeVisible();
  await toHebrew(page);
  await expect(page.getByText('MyCategory')).toBeVisible();       // verbatim
  await expect(page.getByText('דיור')).toHaveCount(0);            // not localized
});

test('renaming a seed category clears its nameKey so it stays verbatim', async ({ page }) => {
  await openFresh(page, 'Expenses');
  await page.getByText('Housing').click();                        // enter edit mode
  await page.locator('input:focus').fill('MyCategory');
  await page.keyboard.press('Enter');
  await expect(page.getByText('MyCategory')).toBeVisible();
  await toHebrew(page);
  await expect(page.getByText('MyCategory')).toBeVisible();       // typed name kept
  await expect(page.getByText('דיור')).toHaveCount(0);            // no longer a localized seed
});
