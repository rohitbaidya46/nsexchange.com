import { expect, test } from '@playwright/test';
import { rejectCookies } from './helpers';

test('sign up with email, verify OTP and set up mandatory 2FA', async ({ page }) => {
  await page.goto('/signup');
  await rejectCookies(page);
  await expect(page.getByTestId('risk-disclaimer')).toContainText('Trade only what you can afford to lose.');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('Enter your email or mobile number.')).toBeVisible();

  await page.getByLabel('Email or mobile number').fill(`new+${Date.now()}@example.com`);
  await page.getByLabel('Password', { exact: true }).fill('Str0ng!Passw0rd');
  await page.getByLabel('Confirm password').fill('Str0ng!Passw0rd');
  await page.getByRole('checkbox', { name: /I am 18 or older/ }).click();
  await page.getByRole('checkbox', { name: /Risk Disclosure/ }).click();
  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page.getByText(/Enter the 6-digit code we sent to/)).toBeVisible();
  await page.getByLabel('Verification code').fill('000000');
  await page.getByRole('button', { name: 'Verify' }).click();
  await expect(page.getByText('Incorrect code.', { exact: false })).toBeVisible();
  await page.getByLabel('Verification code').fill('123456');
  await page.getByRole('button', { name: 'Verify' }).click();

  await expect(page).toHaveURL(/\/auth\/2fa-setup/);
  await expect(page.getByRole('heading', { name: 'Set up two-factor authentication' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Authenticator QR code' })).toBeVisible();
  await page.getByLabel('Authenticator code').fill('123456');
  await page.getByRole('button', { name: 'Turn on 2FA' }).click();
  await expect(page.getByRole('heading', { name: 'Save your backup codes' })).toBeVisible();
  await page.getByRole('checkbox', { name: /saved my backup codes/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page).toHaveURL(/\/kyc/);
});

test('protected pages redirect to login', async ({ page }) => {
  await page.goto('/wallet');
  await expect(page).toHaveURL(/\/login\?next=%2Fwallet/);
});
