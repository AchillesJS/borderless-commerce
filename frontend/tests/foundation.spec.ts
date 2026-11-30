import { test, expect } from '@playwright/test';
for (const [path, title] of [['', 'From insight to connection.'], ['intelligence', 'Intelligence'], ['studio', 'Studio'], ['copilot', 'Copilot']]) {
 test(`direct seller route /${path} renders and reaches backend`, async ({page})=>{
  await page.goto('/'+path); await expect(page.getByRole('heading',{level:2})).toContainText(title);
  await expect(page.getByRole('status').last()).toContainText('Backend & SQLite ready');
  await expect(page.getByRole('navigation').locator('[aria-current="page"]')).toHaveCount(1);
 });
}
test('navigation, reload, and real WebSocket round trip through Vite proxy', async({page})=>{
 await page.goto('/'); await expect(page.getByRole('heading',{level:2})).toContainText('From insight');
 for(const title of ['Studio','Copilot','Intelligence']) { await page.getByRole('navigation').getByRole('link',{name:title,exact:true}).click(); await expect(page.getByRole('heading',{level:2})).toContainText(title); }
 await page.goto('/live'); await page.reload(); await expect(page.getByRole('navigation')).toHaveCount(0);
 await expect(page.getByRole('heading',{level:2})).toContainText('Live');
 await expect(page.locator('.diagnostics')).not.toHaveAttribute('open','');
 await page.getByText('Development diagnostics',{exact:true}).click();
 await expect(page.getByTestId('ws-status')).toHaveText('Connected'); await page.getByRole('button',{name:'Send ping'}).click(); await expect(page.getByText('Pong received',{exact:false})).toBeVisible();
});
