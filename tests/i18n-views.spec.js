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

test('Debts view translates to Hebrew', async ({ page }) => {
  // Seed a loan so the Debt Payoff Timeline section renders
  await page.goto('/index.html');
  await page.evaluate(() => {
    localStorage.setItem('financial-planner-data', JSON.stringify({
      loans: [{ id: 1, name: 'Test Loan', balance: 50000, interestRate: 4, remainingMonths: 60, monthlyPayment: 920 }],
    }));
  });
  await open(page, 'Debts');
  await toHebrew(page);
  await expect(page.getByText('הלוואות', { exact: true })).toBeVisible();   // Loans
  await expect(page.getByText('משכנתאות', { exact: true })).toBeVisible();  // Mortgages
  await expect(page.getByText('ציר זמן לסילוק חוב')).toBeVisible();          // Debt Payoff Timeline
});

test('Assets view translates to Hebrew', async ({ page }) => {
  await open(page, 'Assets');
  await toHebrew(page);
  await expect(page.getByText('חשבונות', { exact: true })).toBeVisible();  // Accounts
  await expect(page.getByText('רווח (₪)')).toBeVisible();                   // Profit
  await expect(page.getByText('נכסים לאורך זמן')).toBeVisible();            // Assets Over Time
});

test('Expenses view translates to Hebrew', async ({ page }) => {
  await open(page, 'Expenses');
  await toHebrew(page);
  await expect(page.getByText('הוצאות בסיס')).toBeVisible();       // Base Expenses
  await expect(page.getByText('הוצאות לאורך זמן')).toBeVisible();  // Expenses Over Time
});

test('Dashboard view translates to Hebrew', async ({ page }) => {
  await open(page, 'Financial Plan');
  await page.getByTestId('lang-toggle').click();
  await expect(page.getByText('סקירה פיננסית')).toBeVisible();      // Financial Overview
  await expect(page.getByText('עצמאות כלכלית')).toBeVisible();      // Financial Independence
  await expect(page.getByText('יתרות נכסים לאורך זמן')).toBeVisible(); // Asset Balances Over Time
  await expect(page.getByText('אסטרטגיית משיכה')).toBeVisible();       // Withdrawal Strategy (AssetDetailChart)
  await expect(page.getByText('Withdrawal Strategy')).toHaveCount(0);   // no English leak
});

test('Export dialog translates to Hebrew', async ({ page }) => {
  await open(page, 'Assets');
  await toHebrew(page);
  await page.getByRole('button', { name: '📥' }).click(); // open export popup
  await expect(page.getByText('פורמט ייצוא')).toBeVisible(); // Export Format
});

test('Dashboard chart labels translate to Hebrew', async ({ page }) => {
  await open(page, 'Financial Plan');
  await toHebrew(page);
  await expect(page.getByText('תזרים שנתי')).toBeVisible(); // Annual Flow (chart.annualFlow)
});
