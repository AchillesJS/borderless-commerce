import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import type { Product } from '../../contracts/types';

const products = JSON.parse(readFileSync('../backend/tests/fixtures/synthetic-products.json', 'utf8'));
const evidence = JSON.parse(readFileSync('../backend/tests/fixtures/synthetic-evidence.json', 'utf8'));
const reviews = readFileSync('../backend/tests/fixtures/synthetic-reviews.csv', 'utf8');

test('empty catalog, atomic imports, product details and provenance survive reload', async ({ page, request }) => {
  await page.goto('/catalog');
  await expect(page.getByRole('heading', { level: 2 })).toContainText('Product Catalog');
  await expect(page.getByText('暂无商品 / No products yet')).toBeVisible();
  expect((await request.post('/api/imports/products', { data: products })).status()).toBe(201);
  expect((await request.post('/api/imports/evidence', { data: evidence })).status()).toBe(201);
  expect((await request.post('/api/imports/reviews', { data: reviews, headers: { 'Content-Type': 'text/csv' } })).status()).toBe(201);
  expect((await request.post('/api/imports/reviews', { data: reviews, headers: { 'Content-Type': 'text/csv' } })).status()).toBe(409);
  await page.reload();
  await expect(page.getByText('合成测试数据 / Synthetic test data')).toBeVisible();
  await expect(page.getByText(/评论 \/ Reviews: 1/)).toBeVisible();
  await page.getByRole('link', { name: products[0].localized_names['zh-CN'], exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/catalog/${products[0].id}$`));
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(products[0].localized_names['zh-CN']);
  await expect(page.getByText('SYNTHETIC characteristic')).toBeVisible();
  await expect(page.getByText(/1234 CNY/)).toBeVisible();
  await expect(page.getByText('未核验 / Unverified', { exact: true })).toBeVisible();
  await expect(page.getByText('合成证据 / Synthetic evidence')).toBeVisible();
  await expect(page.getByText('评论数量 / Review count: 1')).toBeVisible();
  await expect(page.getByText('未知 / Unknown', { exact: true }).first()).toBeVisible();
  await page.reload();
  await expect(page.getByText(evidence[0].source_reference, { exact: false })).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('catalog-desktop.png'), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('heading', { level: 2 })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await expect(page.locator('header')).toHaveCount(1);
  await page.getByRole('heading', { name: '合规状态 / Compliance status', exact: true }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: test.info().outputPath('catalog-mobile.png') });
  await page.getByRole('link', { name: /Back to catalog/ }).click();
  await expect(page.getByRole('heading', { level: 2 })).toContainText('Product Catalog');
  // Updates use the same generated Product type and are reflected in the browser.
  const product: Product = (await (await request.get(`/api/products/${products[0].id}`)).json()).product;
  product.price_minor = null;
  product.currency = null;
  expect((await request.put(`/api/products/${product.id}`, { data: product })).status()).toBe(200);
  await page.reload();
  await expect(page.getByText(/产地 \/ Origin: 未知/)).toContainText('未知 / Unknown');
});

test('missing product has a useful error and a catalog return link', async ({ page }) => {
  await page.goto('/catalog/99999999-9999-4999-8999-999999999999');
  await expect(page.getByRole('alert')).toContainText('Product not found');
  await page.getByRole('link', { name: /Back to catalog/ }).click();
  await expect(page.getByRole('heading', { level: 2 })).toContainText('Product Catalog');
});
