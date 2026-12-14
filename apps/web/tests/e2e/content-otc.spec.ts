import { expect, test } from '@playwright/test';
import { login, rejectCookies } from './helpers';

test('footer support and product links all resolve (no 404s)', async ({ page }) => {
  await page.goto('/');
  await rejectCookies(page);
  const footer = page.getByRole('contentinfo');
  await expect(footer.getByRole('link', { name: 'FAQ' })).toBeVisible();
  const hrefs = await footer.locator('a[href^="/"]').evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute('href')!))]);
  expect(hrefs).toEqual(expect.arrayContaining(['/help', '/announcements', '/news', '/faq', '/contact', '/otc', '/sell']));
  for (const href of hrefs) {
    await page.goto(href);
    await expect(page.getByRole('heading', { level: 1 }), href).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Page not found' }), href).toHaveCount(0);
  }
});

test('announcements filter and article, news, FAQ, contact, old help links', async ({ page }) => {
  await page.goto('/announcements');
  await rejectCookies(page);
  await expect(page.getByText('Pinned')).toBeVisible();
  await page.getByRole('button', { name: 'Compliance' }).click();
  await expect(page.getByRole('heading', { level: 2 })).toHaveCount(1);
  await page.getByRole('link', { name: /TDS statements and annual tax statement/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'TDS statements and annual tax statement' })).toBeVisible();

  await page.goto('/news');
  await page.getByRole('link', { name: /Stablecoins are not bank deposits/ }).click();
  await expect(page.getByText(/not covered by deposit insurance/)).toBeVisible();

  await page.goto('/faq');
  await page.getByRole('button', { name: 'How does escrow protect me?' }).click();
  await expect(page.getByText(/released only when the seller confirms payment/)).toBeVisible();

  await page.goto('/contact');
  await expect(page.getByRole('link', { name: 'support@ns.exchange' })).toBeVisible();
  await expect(page.getByText('Grievance Officer')).toBeVisible();

  await page.goto('/support/how-to-complete-kyc');
  await expect(page).toHaveURL(/\/help\/how-to-complete-kyc$/);
  await expect(page.getByRole('heading', { name: 'How to complete KYC' })).toBeVisible();
});

test('OTC desk: minimum enforced, request a quote, listed in history', async ({ page }) => {
  await login(page, undefined, undefined, '/otc');
  await page.getByLabel('Amount', { exact: true }).fill('1000000');
  await page.getByRole('button', { name: 'Request quote' }).click();
  await expect(page.getByText('The OTC minimum is ₹25,00,000.')).toBeVisible();

  await page.getByLabel('Amount', { exact: true }).fill('3000000');
  await page.getByLabel('Contact name').fill('Arjun Mehta');
  await page.getByLabel('Contact mobile').fill('+919876543210');
  await page.getByRole('button', { name: 'Request quote' }).click();
  await expect(page.getByText('Request sent')).toBeVisible();
  await expect(page.getByRole('list', { name: 'My OTC requests' }).getByText('Submitted')).toBeVisible();

  await page.getByRole('link', { name: 'History → OTC' }).click();
  await expect(page.getByRole('table', { name: 'OTC history' }).getByText('Bank (INR)')).toBeVisible();
});
