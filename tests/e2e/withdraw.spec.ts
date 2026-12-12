import { expect, test } from '@playwright/test';
import { login } from './helpers';

test('crypto withdrawal with Travel Rule (exchange), 2FA + OTP, whitelist', async ({ page }) => {
  await login(page, undefined, undefined, '/wallet');
  await expect(page.getByRole('table', { name: 'Balances by asset' })).toBeVisible();
  await page.goto('/wallet/withdraw/USDT');

  await page.getByLabel('Network').selectOption('TRC20');
  await page.getByLabel('Destination address').fill('0xnotatronaddress');
  await page.getByLabel('Amount (USDT)').fill('50');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText("This doesn't look like a valid Tron (TRC20) address.")).toBeVisible();
  await page.getByLabel('Destination address').fill('TXYZopYRdj2D9XRtbG411XZZ3kM5VkAeBf');
  await page.getByRole('button', { name: 'Continue' }).click();

  await expect(page.getByText('Is this address at another exchange or your own wallet?')).toBeVisible();
  await page.getByRole('radio', { name: /Another exchange/ }).click();
  await page.getByLabel('Exchange', { exact: true }).selectOption('coindcx');
  await page.getByLabel('Beneficiary name').fill('Arjun Mehta');
  await page.getByRole('button', { name: 'Continue' }).click();

  await expect(page.getByText('CoinDCX · Arjun Mehta')).toBeVisible();
  await page.getByRole('checkbox', { name: /Save this address to my withdrawal whitelist/ }).click();
  await page.getByLabel('Label').fill('My CoinDCX');
  await page.getByRole('button', { name: 'Confirm withdrawal' }).click();
  await expect(page.getByText('Enter the 6-digit code from your authenticator app.')).toBeVisible();
  await page.getByLabel('Authenticator (2FA) code').fill('123456');
  await page.getByRole('button', { name: 'Send code' }).click();
  await expect(page.getByRole('button', { name: /Resend in/ })).toBeDisabled();
  await page.getByLabel('Email verification code').fill('123456');
  await page.getByRole('button', { name: 'Confirm withdrawal' }).click();
  await expect(page.getByRole('heading', { name: 'Withdrawal submitted' })).toBeVisible();

  await page.goto('/account/security');
  await expect(page.getByText('My CoinDCX')).toBeVisible();
});

test('crypto withdrawal to own wallet requires declaration and ownership proof', async ({ page }) => {
  await login(page, undefined, undefined, '/wallet/withdraw/XRP');
  await page.getByLabel('Network').selectOption('XRP');
  await page.getByLabel('Destination address').fill('rEb8TK3gBgk5auZkwc6sHnwrGVJH8DuaLh');
  await page.getByLabel('Amount (XRP)').fill('25');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText(/Destination tag is required/)).toBeVisible();
  await page.getByLabel('Destination tag').fill('12345');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('radio', { name: /My own wallet/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('Please confirm the declaration.')).toBeVisible();
  await page.getByRole('checkbox', { name: /this is my own self-hosted wallet/ }).click();
  await page.getByLabel('Signature').fill('3045022100c0ffee0123456789abcdef');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('My own wallet', { exact: true })).toBeVisible();
});

test('INR deposit shows masked virtual account, third-party warning and UTR form', async ({ page }) => {
  await login(page, undefined, undefined, '/wallet/deposit/INR');
  await expect(page.getByText('Deposit only from your own verified bank account')).toBeVisible();
  await expect(page.getByText(/Third-party deposits are refunded/)).toBeVisible();
  await expect(page.getByText(/^•+\d{4}$/)).toBeVisible();
  await page.getByLabel('UTR / reference number').fill('123');
  await page.getByLabel('Amount (₹)').fill('5000');
  await page.getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByText(/Enter a valid UTR/)).toBeVisible();
  await page.getByLabel('UTR / reference number').fill('987654321012');
  await page.getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByText(/We'll credit ₹5,000.00/)).toBeVisible();
});
