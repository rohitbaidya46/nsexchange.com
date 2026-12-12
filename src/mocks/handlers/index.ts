import { publicHandlers } from './public';
import { authHandlers } from './auth';
import { kycHandlers } from './kyc';
import { tradingHandlers } from './trading';
import { accountHandlers } from './account';
import { wsHandlers } from './ws';

export const handlers = [...publicHandlers, ...authHandlers, ...kycHandlers, ...tradingHandlers, ...accountHandlers, ...wsHandlers];
