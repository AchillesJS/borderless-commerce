import { test, expect } from '@playwright/test';
import { readFileSync, mkdirSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';

test('responsive seller and independent viewer, persistent UI locale, actual records and integrated journey controls', async({page,request})=>{
 test.setTimeout(60000);
 const source=JSON.parse(readFileSync('../backend/tests/fixtures/synthetic-products.json','utf8'))[0];
 const product={...source,id:randomUUID(),name:'SYNTHETIC · Design verification',localized_names:{'en':'SYNTHETIC · Design verification','zh-CN':'合成 · 设计验证商品'}};
 expect((await request.post('/api/imports/products',{data:[product]})).status()).toBe(201);
 const shots=resolve('../artifacts/task010a/screenshots');mkdirSync(shots,{recursive:true});
 await page.goto('/');await page.getByRole('button',{name:'About this workspace'}).click();await expect(page.getByRole('dialog')).toBeVisible();await page.keyboard.press('Escape');await expect(page.getByRole('dialog')).not.toBeVisible();
 for(const size of [{width:1440,height:1000},{width:390,height:844}]) {
  await page.setViewportSize(size);
  for(const [path,name] of [['/','overview'],['/intelligence','intelligence'],['/studio','studio'],['/copilot','copilot'],['/catalog','catalog'],['/catalog/'+product.id,'product-detail'],['/live','viewer']]) {
   await page.goto(path);await expect(page.getByRole('heading',{level:2})).toBeVisible();
   if(path==='/')await expect(page.getByText('Loaded product records')).toBeVisible();
   if(path==='/catalog')await expect(page.getByText(product.name,{exact:true})).toBeVisible();
   if(path==='/intelligence'||path==='/copilot')await page.getByLabel('Intelligence product').selectOption(product.id);
   if(path==='/studio') {await page.getByLabel('Select product',{exact:true}).selectOption(product.id);await expect(page.getByTestId('active-product')).toBeVisible();expect(await page.locator('[data-integration-slot]').count()).toBe(2);}
   if(path==='/live'){await expect(page.getByRole('navigation')).toHaveCount(0);await expect(page.locator('.diagnostics')).not.toHaveAttribute('open','');await expect(page.locator('[data-integration-slot="story"]')).toHaveCount(0);}
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
   await page.screenshot({path:resolve(shots,`${name}-${size.width===390?'mobile':'desktop'}.png`),fullPage:true});
  }
 }
 await page.goto('/studio');await page.getByLabel('Interface language').selectOption('zh-CN');
 await expect(page.getByRole('heading',{level:2})).toHaveText('直播演播室');
 await expect(page.getByRole('navigation').getByRole('link',{name:'总览',exact:true})).toBeVisible();
 await page.reload();await expect(page.locator('html')).toHaveAttribute('lang','zh-CN');
 await page.screenshot({path:resolve(shots,'studio-chinese-mobile.png'),fullPage:true});
 await page.goto('/live');await page.getByLabel('Subtitle language').selectOption('zh-CN');await page.getByLabel('Display currency',{exact:true}).selectOption('USD');await page.getByLabel('Display language',{exact:true}).selectOption('en');
 await page.getByLabel('Interface language').selectOption('en');
 await expect(page.getByLabel('Subtitle language')).toHaveValue('zh-CN');await expect(page.getByLabel('Display currency',{exact:true})).toHaveValue('USD');await expect(page.getByLabel('Display language',{exact:true})).toHaveValue('en');
});
