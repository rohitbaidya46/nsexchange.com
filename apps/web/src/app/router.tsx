import { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate, Outlet, useParams, type RouteObject } from 'react-router-dom';
import { LaunchGate } from './LaunchGate';
import { AppLayout } from '@/components/layout/AppLayout';
import { CookieConsent } from '@/components/layout/CookieConsent';
import { PageLoader } from '@/components/layout/PageLoader';
import { GuestOnly, RequireAuth, SensitiveArea } from '@/features/auth/guards';
import { RouteError } from './RouteError';

const Landing = lazy(() => import('@/features/landing/LandingPage'));
const Markets = lazy(() => import('@/features/markets/MarketsPage'));
const Trade = lazy(() => import('@/features/trade/TradePage'));
const Login = lazy(() => import('@/features/auth/LoginPage'));
const Signup = lazy(() => import('@/features/auth/SignupPage'));
const TwoFactorSetup = lazy(() => import('@/features/auth/TwoFactorSetupPage'));
const OAuthCallback = lazy(() => import('@/features/auth/OAuthCallbackPage'));
const BetaLogin = lazy(() => import('@/features/auth/BetaLoginPage'));
const Kyc = lazy(() => import('@/features/kyc/KycPage'));
const Wallet = lazy(() => import('@/features/wallet/WalletPage'));
const InrDeposit = lazy(() => import('@/features/wallet/InrDepositPage'));
const InrWithdraw = lazy(() => import('@/features/wallet/InrWithdrawPage'));
const CryptoDeposit = lazy(() => import('@/features/wallet/CryptoDepositPage'));
const CryptoWithdraw = lazy(() => import('@/features/wallet/CryptoWithdrawPage'));
const Swap = lazy(() => import('@/features/swap/SwapPage'));
const Sell = lazy(() => import('@/features/sell/SellPage'));
const SellReceipt = lazy(() => import('@/features/sell/SellReceiptPage'));
const P2p = lazy(() => import('@/features/p2p/P2pPage'));
const P2pOrder = lazy(() => import('@/features/p2p/P2pOrderPage'));
const P2pOrders = lazy(() => import('@/features/p2p/P2pOrdersPage'));
const P2pMerchant = lazy(() => import('@/features/p2p/MerchantPage'));
const Otc = lazy(() => import('@/features/otc/OtcPage'));
const Announcements = lazy(() => import('@/features/content/AnnouncementsPage'));
const News = lazy(() => import('@/features/content/NewsPage'));
const Faq = lazy(() => import('@/features/content/FaqPage'));
const Contact = lazy(() => import('@/features/content/ContactPage'));
const History = lazy(() => import('@/features/history/HistoryPage'));
const Account = lazy(() => import('@/features/account/AccountPage'));
const Fees = lazy(() => import('@/features/static/FeesPage'));
const ApiPage = lazy(() => import('@/features/static/ApiPage'));
const Support = lazy(() => import('@/features/support/SupportPage'));
const Legal = lazy(() => import('@/features/legal/LegalPage'));
const NotFound = lazy(() => import('./NotFound'));

function LegacyTradeRedirect() {
  const { symbol = 'BTC-INR' } = useParams();
  return <Navigate to={`/spot/${symbol}`} replace />;
}

function LegacySupportRedirect() {
  const { slug = '' } = useParams();
  return <Navigate to={`/help/${slug}`} replace />;
}

function Root() {
  return (
    <>
      <Suspense fallback={<PageLoader />}>
        <Outlet />
      </Suspense>
      <CookieConsent />
    </>
  );
}

/**
 * Routing map (see README "Routing map").
 * LaunchGate wraps everything: while Coming soon is on, only /legal/{terms,privacy,risk-disclosure}
 * and /beta-login render; everything else shows the Coming soon page.
 */
export const routes: RouteObject[] = [
  {
    element: <Root />,
    errorElement: <RouteError />,
    children: [
      {
        element: <LaunchGate />,
        children: [
          { path: '/beta-login', element: <BetaLogin /> },
          {
            element: <AppLayout />,
            children: [
              { index: true, element: <Landing /> },
              { path: 'markets', element: <Markets /> },
              { path: 'spot', element: <Navigate to="/spot/BTC-INR" replace /> },
              { path: 'spot/:symbol', element: <Trade /> },
              // Old links: /trade/* → /spot/*
              { path: 'trade', element: <Navigate to="/spot/BTC-INR" replace /> },
              { path: 'trade/:symbol', element: <LegacyTradeRedirect /> },
              { path: 'swap', element: <Swap /> },
              { path: 'sell', element: <Sell /> },
              { path: 'p2p', element: <P2p /> },
              { path: 'p2p/merchant/:id', element: <P2pMerchant /> },
              { path: 'fees', element: <Fees /> },
              { path: 'api', element: <ApiPage /> },
              { path: 'otc', element: <Otc /> },
              { path: 'help', element: <Support /> },
              { path: 'help/:slug', element: <Support /> },
              // Old links: /support/* → /help/*
              { path: 'support', element: <Navigate to="/help" replace /> },
              { path: 'support/:slug', element: <LegacySupportRedirect /> },
              { path: 'announcements', element: <Announcements /> },
              { path: 'announcements/:slug', element: <Announcements /> },
              { path: 'news', element: <News /> },
              { path: 'news/:slug', element: <News /> },
              { path: 'faq', element: <Faq /> },
              { path: 'contact', element: <Contact /> },
              { path: 'legal/:doc', element: <Legal /> },
              {
                element: <GuestOnly />,
                children: [
                  { path: 'login', element: <Login /> },
                  { path: 'signup', element: <Signup /> },
                ],
              },
              { path: 'auth/callback/:provider', element: <OAuthCallback /> },
              {
                element: <RequireAuth allowNo2fa />,
                children: [{ path: 'auth/2fa-setup', element: <TwoFactorSetup /> }],
              },
              {
                element: <RequireAuth />,
                children: [
                  {
                    element: <SensitiveArea />,
                    children: [
                      { path: 'kyc', element: <Kyc /> },
                      { path: 'wallet', element: <Wallet /> },
                      { path: 'wallet/deposit/INR', element: <InrDeposit /> },
                      { path: 'wallet/withdraw/INR', element: <InrWithdraw /> },
                      { path: 'wallet/deposit/:asset', element: <CryptoDeposit /> },
                      { path: 'wallet/withdraw/:asset', element: <CryptoWithdraw /> },
                      { path: 'sell/:id', element: <SellReceipt /> },
                      { path: 'p2p/orders', element: <P2pOrders /> },
                      { path: 'p2p/order/:id', element: <P2pOrder /> },
                      { path: 'history', element: <History /> },
                      { path: 'history/:tab', element: <History /> },
                      { path: 'account', element: <Account /> },
                      { path: 'account/:tab', element: <Account /> },
                    ],
                  },
                ],
              },
              { path: '*', element: <NotFound /> },
            ],
          },
        ],
      },
    ],
  },
];

export const ROUTER_FUTURE = {
  v7_relativeSplatPath: true,
  v7_fetcherPersist: true,
  v7_normalizeFormMethod: true,
  v7_partialHydration: true,
  v7_skipActionErrorRevalidation: true,
} as const;

export const createRouter = () => createBrowserRouter(routes, { future: ROUTER_FUTURE, basename: import.meta.env.BASE_URL.replace(/\/+$/, '') || '/' });
