import { expect, test, type Page } from '@playwright/test';
import { DEMO, login } from './helpers';

const png = { name: 'payment.png', mimeType: 'image/png', buffer: Buffer.from('89504e470d0a1a0a', 'hex') };

async function openOrder(page: Page, side: 'buy' | 'sell', amount: string) {
  await login(page, undefined, undefined, side === 'sell' ? '/p2p?side=sell' : '/p2p');
  await expect(page.getByTestId('p2p-limits')).toBeVisible();
  await page.getByRole('button', { name: `${side === 'buy' ? 'Buy' : 'Sell'} USDT with KavyaTrades` }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel(side === 'buy' ? 'I want to pay (₹)' : 'I want to receive (₹)').fill(amount);
  await dialog.getByRole('button', { name: side === 'buy' ? 'Open buy order' : 'Lock USDT and open sell order' }).click();
  await expect(page).toHaveURL(/\/p2p\/order\/p2po_/);
}

test('P2P buy: pay merchant from own account, upload proof, chat, escrow released to wallet', async ({ page }) => {
  await openOrder(page, 'buy', '5000');
  await expect(page.getByTestId('payee').getByText('KAVYA ENTERPRISES')).toBeVisible();
  await expect(page.getByText('Pay only from your own account')).toBeVisible();

  await page.getByRole('textbox', { name: 'Chat message' }).fill('Paying now via IMPS');
  await page.getByRole('button', { name: 'Send message' }).click();
  const chat = page.getByRole('log', { name: 'Order chat' });
  await expect(chat.getByText('Paying now via IMPS')).toBeVisible();
  await expect(chat.getByText('Okay, noted.')).toBeVisible();

  await page.getByLabel('Upload payment proof').setInputFiles(png);
  await expect(chat.getByText('Payment proof: payment.png')).toBeVisible();

  await page.getByRole('button', { name: 'I have paid' }).click();
  const confirm = page.getByRole('dialog', { name: 'Confirm you’ve paid' });
  await expect(confirm.getByRole('button', { name: 'Confirm payment' })).toBeDisabled();
  await confirm.getByRole('checkbox').click();
  await confirm.getByRole('button', { name: 'Confirm payment' }).click();
  await expect(page.getByText(/Waiting for KavyaTrades to confirm your payment/)).toBeVisible();

  // The mock merchant releases escrow a few seconds after payment is marked.
  await expect(page.getByText(/USDT added to your wallet/)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('list', { name: 'Order progress' }).getByText('Released')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Chat message' })).toBeDisabled();
});

test('P2P sell: USDT locked in escrow, buyer pays, release with 2FA, TDS recorded', async ({ page }) => {
  await openOrder(page, 'sell', '2000');
  await expect(page.getByText(/is locked in escrow\. If the buyer doesn’t pay in time/)).toBeVisible();
  await expect(page.getByText('The buyer says they’ve paid ₹2,000.00')).toBeVisible({ timeout: 15_000 });

  await page.getByRole('button', { name: 'Release USDT' }).click();
  const dialog = page.getByRole('dialog', { name: 'Release USDT with 2FA' });
  await dialog.getByLabel('Authenticator code').fill(DEMO.code);
  await dialog.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByText(/You released .* USDT to the buyer/)).toBeVisible();

  await page.getByRole('link', { name: 'View TDS statement' }).click();
  await expect(page.getByRole('table', { name: 'TDS history' }).getByText('USDT/INR (P2P)')).toBeVisible();
  await page.getByRole('tab', { name: 'P2P' }).click();
  await expect(page.getByRole('table', { name: 'P2P history' }).getByText('Released').first()).toBeVisible();
});

test('P2P sell: payment not received, open a dispute and add evidence', async ({ page }) => {
  await openOrder(page, 'sell', '1500');
  await expect(page.getByRole('button', { name: 'I haven’t received the payment' })).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'I haven’t received the payment' }).click();
  const dialog = page.getByRole('dialog', { name: 'Open a dispute' });
  await dialog.getByRole('button', { name: 'Open dispute' }).click();
  await expect(dialog.getByText('Describe what happened (at least 10 characters).')).toBeVisible();
  await dialog.getByLabel('What happened?').fill('No credit in my HDFC account after 20 minutes. Checked statement.');
  await dialog.getByRole('button', { name: 'Open dispute' }).click();

  const dispute = page.getByTestId('dispute');
  await expect(dispute.getByText('Open: waiting for evidence')).toBeVisible();
  await expect(page.getByRole('log', { name: 'Order chat' }).getByText(/from NS Exchange support/)).toBeVisible();
  await expect(page.getByText('The USDT stays locked in escrow while our team reviews the dispute below.')).toBeVisible();

  await page.getByLabel('Add dispute evidence').setInputFiles({ ...png, name: 'statement.png' });
  await expect(dispute.getByText('Under review by NS Exchange')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Release USDT' })).toHaveCount(0);
});

test('UPI IDs: only IDs in your own KYC name can be added', async ({ page }) => {
  await login(page, undefined, undefined, '/account/bank-upi');
  await expect(page.getByText('HDFC Bank ••••4321')).toBeVisible();
  await page.getByLabel('Add a UPI ID').fill('not-a-upi');
  await page.getByRole('button', { name: 'Verify and add' }).click();
  await expect(page.getByText('Enter a valid UPI ID, like name@bank.')).toBeVisible();
  await page.getByLabel('Add a UPI ID').fill('someone.other@okicici');
  await page.getByRole('button', { name: 'Verify and add' }).click();
  await expect(page.getByText(/registered to a different name/)).toBeVisible();
  await page.getByLabel('Add a UPI ID').fill('arjun.m@ybl');
  await page.getByRole('button', { name: 'Verify and add' }).click();
  await expect(page.getByRole('list', { name: 'Your UPI IDs' }).getByText('ar••••.m@ybl')).toBeVisible();
});
