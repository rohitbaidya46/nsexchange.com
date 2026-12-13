import { expect, test } from '@playwright/test';
import { login } from './helpers';

test('complete KYC: PAN, DigiLocker, liveness, location, profile, penny drop, submit', async ({ page }) => {
  await login(page, 'new@nsexchange.test', 'Demo@12345', '/kyc');

  // Trading is blocked until KYC is approved.
  await page.goto('/trade/BTC-INR');
  await expect(page.getByRole('region', { name: 'KYC required' })).toBeVisible();
  await page.getByRole('link', { name: 'Start KYC' }).click();

  await page.getByLabel('PAN', { exact: true }).fill('ABCDE1234F');
  await page.getByLabel('Full name as on PAN', { exact: true }).fill('Neha Verma');
  await page.getByLabel('Date of birth', { exact: true }).fill('1994-05-12');
  await page.getByRole('button', { name: 'Verify PAN' }).click();
  await expect(page.getByText('PAN verified')).toBeVisible();
  await expect(page.getByText('••••••234F')).toBeVisible();
  await expect(page.getByText('ABCDE1234F')).toHaveCount(0);
  await page.getByRole('button', { name: 'Continue' }).click();

  await page.getByRole('button', { name: 'Continue with DigiLocker' }).click();
  await expect(page.getByRole('heading', { name: 'Take a live selfie' })).toBeVisible();
  await page.getByRole('button', { name: 'Start liveness check' }).click();

  await expect(page.getByRole('heading', { name: 'Location and IP address' })).toBeVisible({ timeout: 15_000 });
  await page.getByRole('checkbox', { name: /I consent to NS Exchange capturing my geolocation/ }).click();
  await page.getByRole('button', { name: 'Share location' }).click();
  await expect(page.getByText('Location recorded')).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();

  await page.getByLabel('Occupation', { exact: true }).selectOption('salaried');
  await page.getByLabel('Annual income', { exact: true }).selectOption('10l_25l');
  await page.getByRole('button', { name: 'Save and continue' }).click();

  await page.getByLabel('Account number', { exact: true }).fill('50100123456789');
  await page.getByLabel('Confirm account number', { exact: true }).fill('50100123456789');
  await page.getByLabel('IFSC', { exact: true }).fill('HDFC0001234');
  await page.getByRole('button', { name: 'Verify bank account' }).click();
  await expect(page.getByText('Matched (100%)')).toBeVisible();
  await expect(page.getByText('••••••••••6789')).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();

  await expect(page.getByRole('heading', { name: 'Review and submit' })).toBeVisible();
  await page.getByRole('button', { name: 'Submit for verification' }).click();
  await expect(page.getByText('Please confirm the declaration.')).toBeVisible();
  await page.getByRole('checkbox', { name: /I declare that the information provided is true/ }).click();
  await page.getByRole('button', { name: 'Submit for verification' }).click();
  await expect(page.getByRole('heading', { name: 'Verification in progress' })).toBeVisible();

  // Mock-only control to simulate the reviewer's decision.
  await page.getByRole('button', { name: 'rejected' }).click();
  await expect(page.getByRole('heading', { name: "We couldn't verify your identity" })).toBeVisible();
  await expect(page.getByText(/selfie did not match/)).toBeVisible();
  await page.getByRole('button', { name: 'approved' }).click();
  await expect(page.getByRole('heading', { name: "You're verified" })).toBeVisible();
});
