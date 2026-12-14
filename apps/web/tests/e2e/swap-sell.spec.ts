import { expect, test } from '@playwright/test';
import { DEMO, login } from './helpers';

test('swap ETH to INR: locked quote with countdown, GST and TDS, then confirm', async ({ page }) => {
  await login(page, undefined, undefined, '/swap');
  await page.getByLabel('You pay').selectOption('ETH');
  await page.getByLabel('Amount to swap').fill('0.1');
  await page.getByRole('button', { name: 'Preview swap' }).click();

  const quote = page.getByTestId('swap-quote');
  await expect(quote.getByText(/Rate locked for \d+s/)).toBeVisible();
  await expect(quote.getByText('GST (18% on spread, included)')).toBeVisible();
  await expect(quote.getByText('TDS (1%, Sec 194S)')).toBeVisible();
  await expect(quote.getByText(/Includes a 0\.50% spread/)).toBeVisible();

  await page.getByRole('button', { name: 'Confirm swap' }).click();
  await expect(page.getByRole('heading', { name: 'Swap complete' })).toBeVisible();
  await expect(page.getByText(/TDS was deducted/)).toBeVisible();

  await page.getByRole('link', { name: 'View history' }).click();
  await expect(page).toHaveURL(/\/history\/swaps/);
  await expect(page.getByRole('table', { name: 'Swaps history' }).getByRole('row')).toHaveCount(2);
});

test('swap quote expires and can be refreshed', async ({ page }) => {
  await page.clock.install();
  await login(page, undefined, undefined, '/swap');
  await page.getByLabel('Amount to swap').fill('100');
  await page.getByRole('button', { name: 'Preview swap' }).click();
  await expect(page.getByText(/Rate locked for/)).toBeVisible();
  await page.clock.runFor(13_000);
  await expect(page.getByText('Quote expired')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Confirm swap' })).toBeDisabled();
  await page.getByRole('button', { name: 'Get new quote' }).click();
  await expect(page.getByText(/Rate locked for/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Confirm swap' })).toBeEnabled();
});

test('sell ETH to bank: Live NS Exchange rate breakdown, 2FA, receipt with TDS and UTR', async ({ page }) => {
  await login(page, undefined, undefined, '/sell');
  await page.getByLabel('Coin').selectOption('ETH');
  await page.getByLabel('Amount (ETH)').fill('0.2');
  await page.getByRole('button', { name: 'Get quote' }).click();

  const quote = page.getByTestId('sell-quote');
  await expect(quote.getByText('Live NS Exchange rate')).toBeVisible();
  await expect(page.getByText(/Google/i)).toHaveCount(0);
  for (const row of ['TDS (1%, Sec 194S)', 'Fee', 'GST (18% on fee)', 'You receive']) await expect(quote.getByText(row, { exact: true })).toBeVisible();
  await expect(quote.getByText('HDFC Bank ••••4321')).toBeVisible();

  await page.getByRole('button', { name: 'Sell and send to bank' }).click();
  const dialog = page.getByRole('dialog', { name: 'Confirm sale with 2FA' });
  await dialog.getByLabel('Authenticator code').fill('000000');
  await dialog.getByRole('button', { name: 'Confirm' }).click();
  await expect(dialog.getByText('Incorrect authenticator code.')).toBeVisible();
  await dialog.getByLabel('Authenticator code').fill(DEMO.code);
  await dialog.getByRole('button', { name: 'Confirm' }).click();

  await expect(page).toHaveURL(/\/sell\/sel_/);
  await expect(page.getByRole('heading', { name: 'Sale receipt' })).toBeVisible();
  await expect(page.getByText(/sent to HDFC Bank ••••4321 by IMPS/)).toBeVisible();
  await expect(page.getByText('TDS (1%, Sec 194S)')).toBeVisible();
  await expect(page.getByText(/^IMPS\d+/)).toBeVisible();

  await page.getByRole('link', { name: 'TDS statement' }).click();
  await expect(page.getByRole('table', { name: 'TDS history' }).getByText('ETH/INR (Sell to bank)')).toBeVisible();
});
