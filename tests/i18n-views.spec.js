const { test, expect } = require('@playwright/test');

const LANG_KEY = 'financial-planner-language';

// Shared helpers for i18n view tests
async function open(page, viewName) {
  await page.goto('/index.html');
  await page.evaluate((k) => localStorage.removeItem(k), LANG_KEY);
  await page.reload();
  await page.getByRole('button', { name: viewName }).click();
}

async function toHebrew(page) {
  await page.getByTestId('lang-toggle').click();
}

test('Incomes view translates to Hebrew', async ({ page }) => {
  await open(page, 'Incomes');
  await toHebrew(page);
  await expect(page.getByText('משכורות')).toBeVisible();          // Salaries
  await expect(page.getByText('קצבאות', { exact: true })).toBeVisible(); // Allowances
  await expect(page.getByText('הכנסות לאורך זמן')).toBeVisible();  // Incomes Over Time
});
