import { publicHandlers } from './public';
import { authHandlers } from './auth';
import { kycHandlers } from './kyc';
import { tradingHandlers } from './trading';
import { accountHandlers } from './account';
import { swapSellHandlers } from './swapSell';
import { p2pHandlers } from './p2p';
import { otcContentHandlers } from './otcContent';
import { wsHandlers } from './ws';

export const handlers = [...publicHandlers, ...authHandlers, ...kycHandlers, ...tradingHandlers, ...swapSellHandlers, ...p2pHandlers, ...otcContentHandlers, ...accountHandlers, ...wsHandlers];
