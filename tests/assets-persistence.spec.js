const { test, expect } = require('@playwright/test');

async function openAssets(page) {
  await page.goto('/index.html');
  await page.getByRole('button', { name: 'Assets' }).click();
  // .first(): asset names also appear as <option>s in the surplus-recipient
  // dropdown, so match the table row (rendered first) to stay unambiguous.
  await expect(page.getByText('Hishtalmut').first()).toBeVisible();
}

test('a saved change persists across reload (localStorage)', async ({ page }) => {
  await openAssets(page);

  // Mutate state, then confirm it survives a reload of the same context.
  await expect(page.getByText('New Asset')).toHaveCount(0);
  await page.getByRole('button', { name: '+ Add Asset' }).click();
  await expect(page.getByText('New Asset').first()).toBeVisible();

  await page.reload();
  await page.getByRole('button', { name: 'Assets' }).click();
  await expect(page.getByText('New Asset').first()).toBeVisible();

  const stored = await page.evaluate(() =>
    localStorage.getItem('financial-planner-data'));
  expect(stored, 'expected persisted state in localStorage').not.toBeNull();
});
