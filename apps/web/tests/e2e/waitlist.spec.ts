import { expect, test } from '@playwright/test';
import { rejectCookies } from './helpers';

const LAUNCH = Date.parse('2027-02-19T10:00:00+05:30');

test('Coming soon page: countdown, SEO and waitlist sign-up', async ({ page }) => {
  await page.goto('/');
  await rejectCookies(page);
  await expect(page).toHaveTitle('NS Exchange – Coming soon, 19 Feb 2027');
  await expect(page.getByRole('heading', { level: 1, name: 'NS Exchange is coming soon' })).toBeVisible();
  await expect(page.getByText("India's compliant crypto exchange. Launching 19 February 2027.")).toBeVisible();
  await expect(page.getByText('Launch time: 10:00 AM IST')).toBeVisible();
  // Hidden until VITE_FIU_REG_NO is set to the real RE-ID.
  await expect(page.getByTestId('fiu-line')).toHaveCount(0);
  await expect(page.getByTestId('risk-disclaimer').first()).toContainText('Crypto prices can move sharply. Trade only what you can afford to lose. Crypto assets are unregulated and highly risky.');
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /og-image\.png$/);

  // Validation
  await page.getByRole('button', { name: 'Join the waitlist' }).click();
  await expect(page.getByText('Enter your full name.')).toBeVisible();
  await expect(page.getByText('Please tick the box to agree before joining.')).toBeVisible();

  await page.getByLabel('Full name').fill('Priya Sharma');
  await page.getByLabel('Email').fill(`priya+${Date.now()}@example.com`);
  await page.getByLabel(/Mobile number/).fill('98765 43210');
  await page.getByRole('checkbox', { name: /I agree to receive launch updates/ }).click();
  await page.waitForTimeout(1600); // bot-timing guard
  await page.getByRole('button', { name: 'Join the waitlist' }).click();
  await expect(page.getByText("You're on the list. We'll notify you before launch.")).toBeVisible();
  await expect(page.getByText('Share your link to move up the list')).toBeVisible();

  const storage = await page.evaluate(() => Object.keys(localStorage));
  expect(storage).toEqual(['ns_waitlist_joined']);
});

test('every public route shows Coming soon, except legal pages and /beta-login', async ({ page }) => {
  for (const path of ['/markets', '/spot/BTC-INR', '/signup', '/legal/aml-kyc']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1, name: 'NS Exchange is coming soon' })).toBeVisible();
  }
  await page.goto('/legal/privacy');
  await expect(page.getByRole('heading', { level: 1, name: 'Privacy Policy' })).toBeVisible();
  await page.goto('/beta-login');
  await expect(page.getByRole('heading', { name: 'Closed beta access' })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
});

test('swaps to the full landing page when the countdown hits zero, without reloading', async ({ page }) => {
  await page.clock.install({ time: LAUNCH - 3_000 });
  await page.goto('/');
  await rejectCookies(page);
  await expect(page.getByRole('heading', { level: 1, name: 'NS Exchange is coming soon' })).toBeVisible();
  await expect(page.getByTestId('countdown')).toContainText('00');
  await page.evaluate(() => ((window as unknown as { __loaded: boolean }).__loaded = true));
  await page.clock.runFor(4_000);
  await expect(page.getByRole('heading', { level: 1, name: /Buy, sell and trade crypto in India/ })).toBeVisible();
  // Same document: the marker survives, so no reload happened.
  expect(await page.evaluate(() => (window as unknown as { __loaded?: boolean }).__loaded)).toBe(true);
});

test('beta testers get the full site behind the gate', async ({ page }) => {
  await page.goto('/beta-login');
  await rejectCookies(page);
  await page.getByLabel('Email').fill('demo@nsexchange.test');
  await page.getByLabel('Invite code').fill('BETA-2027');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Verification code').fill('123456');
  await page.getByRole('button', { name: 'Verify' }).click();
  await page.getByLabel('Authenticator code').fill('123456');
  await page.getByRole('button', { name: 'Verify' }).click();
  await expect(page).toHaveURL(/\/markets/);
  await expect(page.getByRole('heading', { level: 1, name: 'Markets' })).toBeVisible();
});
