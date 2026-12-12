import { setupWorker } from 'msw/browser';
import { handlers } from './handlers';

export async function startMockWorker() {
  const worker = setupWorker(...handlers);
  await worker.start({ onUnhandledRequest: 'bypass', quiet: true });
  console.info('[mocks] MSW enabled. Demo login: demo@nsexchange.test / Demo@12345, OTP and 2FA code 123456. Beta invite: BETA-2027');
  return worker;
}
