import { expect, type Page } from '@playwright/test';

export const DEMO = { email: 'demo@nsexchange.test', password: 'Demo@12345', code: '123456' };

/** Dismiss the cookie banner (choose "Reject non-essential"). */
export async function rejectCookies(page: Page) {
  const btn = page.getByRole('button', { name: 'Reject non-essential' });
  if (await btn.isVisible().catch(() => false)) await btn.click();
}

export async function login(page: Page, email = DEMO.email, password = DEMO.password, next = '/markets') {
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await rejectCookies(page);
  await page.getByLabel('Email or mobile number').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await page.getByLabel('Verification code').fill(DEMO.code);
  await page.getByRole('button', { name: 'Verify' }).click();
  const totp = page.getByLabel('Authenticator code');
  const done = new RegExp(next.replace(/[/]/g, '\\/'));
  await Promise.race([totp.waitFor(), page.waitForURL(done)]);
  if (await totp.isVisible()) {
    await totp.fill(DEMO.code);
    await page.getByRole('button', { name: 'Verify' }).click();
  }
  await expect(page).toHaveURL(new RegExp(next.replace(/[/]/g, '\\/')));
}
