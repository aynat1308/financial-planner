const { test, expect } = require('@playwright/test');
const fs = require('fs');

const LANG_KEY = 'financial-planner-language';

test('CSV export translates to Hebrew', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate((k) => localStorage.removeItem(k), LANG_KEY);
  await page.reload();

  // Activate a view so the export (📥) button becomes visible
  await page.getByRole('button', { name: 'Assets' }).click();

  // Switch to Hebrew
  await page.getByTestId('lang-toggle').click();

  // Open the export popup
  await page.getByRole('button', { name: '📥' }).click();

  // Ensure the Excel (CSV) format is selected
  await page.getByRole('button', { name: /Excel/ }).click();

  // Defaults have every section checked, so the export action should already
  // be enabled - verify rather than assume.
  const exportButton = page.getByRole('button', { name: /EXCEL/ });
  await expect(exportButton).toBeEnabled();

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    exportButton.click(),
  ]);

  const downloadPath = await download.path();
  const content = fs.readFileSync(downloadPath, 'utf8');

  expect(content).toContain('=== סיכום ==='); // Hebrew section marker for SUMMARY
  expect(content).toContain('גיל נוכחי');       // Hebrew header for Current Age
});
