import { test, expect } from '@playwright/test';

for (const [path, title] of [['intelligence', 'Intelligence'], ['studio', 'Studio'], ['live', 'Live'], ['copilot', 'Copilot']]) {
  test(`direct route /${path} renders and reaches backend`, async ({ page }) => {
    await page.goto(`/${path}`);
    await expect(page.getByRole('heading', { level: 2 })).toContainText(title);
    await expect(page.getByRole('status').first()).toContainText('Backend & SQLite ready');
    await expect(page.getByRole('navigation').locator('[aria-current="page"]')).toContainText(title);
  });
}

test('navigation, reload, and real WebSocket round trip through Vite proxy', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/intelligence$/);
  for (const title of ['Studio', 'Copilot', 'Intelligence', 'Live']) {
    await page.getByRole('link', { name: new RegExp(title) }).click();
    await expect(page.getByRole('heading', { level: 2 })).toContainText(title);
  }
  await page.reload();
  await expect(page.getByTestId('ws-status')).toHaveText('Connected');
  await page.getByRole('button', { name: /Send ping/ }).click();
  await expect(page.getByText('Pong received')).toBeVisible();
});
