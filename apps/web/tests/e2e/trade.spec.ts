import { expect, test } from '@playwright/test';
import { login } from './helpers';

test('trade: live book, sell shows fee + GST + 1% TDS before confirm, order fills', async ({ page }) => {
  await login(page, undefined, undefined, '/spot/ETH-INR');
  await expect(page.getByRole('list', { name: 'Asks (sell orders)' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Bids (buy orders)' })).toBeVisible();
  await expect(page.locator('#main').getByTestId('risk-disclaimer')).toBeVisible();

  await page.getByRole('tab', { name: 'sell' }).click();
  await page.getByRole('tab', { name: 'Market' }).click();
  await page.getByLabel('Amount').fill('0.10000');
  await expect(page.getByTestId('tds-line')).toContainText('Est. TDS (1%, Sec. 194S)');

  await page.getByRole('button', { name: 'Sell ETH' }).click();
  const dialog = page.getByRole('dialog', { name: 'Confirm sell order' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText('TDS 1% (est.)')).toBeVisible();
  await expect(dialog.getByText('GST 18% on fee')).toBeVisible();
  await expect(dialog.getByText('Trading fee (est.)')).toBeVisible();
  await dialog.getByRole('button', { name: 'Confirm sell' }).click();
  await expect(page.getByText(/Order filled: sold 0\.10000 ETH/)).toBeVisible();

  // Limit buy below market rests on the book and can be cancelled.
  await page.getByRole('tab', { name: 'buy' }).click();
  await page.getByRole('tab', { name: 'Limit', exact: true }).click();
  await page.getByLabel('Price', { exact: true }).fill('10000');
  await page.getByLabel('Amount').fill('0.50000');
  await expect(page.getByTestId('tds-line')).toHaveCount(0);
  await page.getByRole('button', { name: 'Buy ETH' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Confirm buy' }).click();
  await expect(page.getByText(/Order placed: buy 0\.50000 ETH/)).toBeVisible();
  const row = page.getByRole('row').filter({ hasText: '10,000.00' });
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: /Cancel/ }).click();
  await expect(row).toHaveCount(0);
});

test('markets: search, sort and open a pair', async ({ page }) => {
  await page.goto('/markets');
  await page.getByLabel('Search markets').fill('eth');
  await expect(page.getByRole('row')).toHaveCount(3);
  await page.getByRole('link', { name: /ETH\/INR/ }).click();
  await expect(page).toHaveURL(/\/spot\/ETH-INR/);
});
