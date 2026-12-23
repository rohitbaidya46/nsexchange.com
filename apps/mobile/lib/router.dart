import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'api/generated/models.g.dart';
import 'config/site.dart';
import 'features/account/account_screens.dart';
import 'features/auth/auth_screens.dart';
import 'features/coming_soon/coming_soon_screen.dart';
import 'features/content/content_screens.dart';
import 'features/history/history_screen.dart';
import 'features/home/home_screen.dart';
import 'features/kyc/kyc_screen.dart';
import 'features/legal/legal_screen.dart';
import 'features/markets/markets_screen.dart';
import 'features/notifications/notifications_screen.dart';
import 'features/otc/otc_screen.dart';
import 'features/p2p/p2p_screens.dart';
import 'features/sell/sell_screens.dart';
import 'features/swap/swap_screen.dart';
import 'features/trade/trade_screen.dart';
import 'features/wallet/wallet_screens.dart';
import 'state/providers.dart';
import 'ui/app_shell.dart';
import 'ui/common.dart';

/// Pages anyone can see once the app is live, without logging in.
const _publicPrefixes = [
  '/home', '/markets', '/trade', '/p2p', '/legal', '/help', '/faq', '/fees', '/announcements', '/news', '/contact',
  '/login', '/signup', '/beta-login', '/auth/verify',
];

/// Pages reachable while the Coming soon gate is on (for non-beta users).
bool _allowedWhileComingSoon(String loc) =>
    loc == '/coming-soon' || loc == '/beta-login' || loc == '/auth/verify' || loc == '/auth/2fa-setup' ||
    Site.comingSoonAllowedLegal.any((s) => loc == '/legal/$s');

bool _isPublic(String loc) => _publicPrefixes.any((p) => loc == p || loc.startsWith('$p/')) && !loc.startsWith('/p2p/orders');

const _authPages = {'/login', '/signup', '/beta-login', '/auth/verify'};

/// Pure redirect rules, unit-tested in test/router_test.dart.
String? redirectFor({required String loc, required String fullUri, required bool loading, required bool comingSoon, required User? user}) {
  if (loading) return loc == '/splash' ? null : '/splash';
  final gated = comingSoon && !(user?.betaAccess ?? false);

  if (gated) {
    if (user != null && !user.twoFactorEnabled && loc != '/auth/2fa-setup' && !loc.startsWith('/legal/')) return '/auth/2fa-setup';
    return _allowedWhileComingSoon(loc) ? null : '/coming-soon';
  }
  if (loc == '/splash' || loc == '/coming-soon' || loc == '/') return '/home';

  if (user != null) {
    if (!user.twoFactorEnabled) return loc == '/auth/2fa-setup' || loc.startsWith('/legal/') ? null : '/auth/2fa-setup';
    if (_authPages.contains(loc) || loc == '/auth/2fa-setup') {
      final from = Uri.parse(fullUri).queryParameters['from'];
      return from != null && from.startsWith('/') && !from.startsWith('//') ? from : '/home';
    }
    return null;
  }
  if (loc == '/auth/2fa-setup') return '/login';
  if (!_isPublic(loc)) return Uri(path: '/login', queryParameters: {'from': fullUri}).toString();
  return null;
}

class _RouterRefresh extends ChangeNotifier {
  _RouterRefresh(Ref ref) {
    ref.listen(sessionProvider, (_, _) => notifyListeners());
    ref.listen(comingSoonProvider, (_, _) => notifyListeners());
    ref.listen(remoteProvider, (_, _) => notifyListeners());
  }
}

final rootNavigatorKey = GlobalKey<NavigatorState>();

final routerProvider = Provider<GoRouter>((ref) {
  final refresh = _RouterRefresh(ref);
  ref.onDispose(refresh.dispose);

  GoRoute r(String path, Widget Function(GoRouterState s) b) => GoRoute(path: path, parentNavigatorKey: rootNavigatorKey, builder: (_, s) => b(s));

  final router = GoRouter(
    navigatorKey: rootNavigatorKey,
    initialLocation: '/splash',
    refreshListenable: refresh,
    redirect: (context, state) {
      final session = ref.read(sessionProvider);
      final remote = ref.read(remoteProvider);
      return redirectFor(
        loc: state.matchedLocation,
        fullUri: state.uri.toString(),
        loading: remote.isLoading || (session.isLoading && !session.hasValue),
        comingSoon: ref.read(comingSoonProvider),
        user: session.value,
      );
    },
    errorBuilder: (context, state) => Scaffold(appBar: AppBar(), body: EmptyState(title: context.l10n.errorTitle, body: state.uri.toString())),
    routes: [
      GoRoute(path: '/splash', builder: (_, _) => const SplashScreen()),
      GoRoute(path: '/coming-soon', builder: (_, _) => const ComingSoonScreen()),
      GoRoute(path: '/beta-login', builder: (_, _) => const BetaLoginScreen()),
      GoRoute(path: '/login', builder: (_, _) => const LoginScreen()),
      GoRoute(path: '/signup', builder: (_, _) => const SignupScreen()),
      GoRoute(
        path: '/auth/verify',
        redirect: (_, s) => s.extra is AuthChallenge ? null : '/login',
        builder: (_, s) => ChallengeScreen(challenge: s.extra! as AuthChallenge),
      ),
      GoRoute(path: '/auth/2fa-setup', builder: (_, _) => const TwoFaSetupScreen()),
      GoRoute(path: '/legal/:slug', builder: (_, s) => LegalScreen(slug: s.pathParameters['slug']!)),

      StatefulShellRoute.indexedStack(
        builder: (context, state, shell) => AppShell(shell: shell),
        branches: [
          StatefulShellBranch(routes: [GoRoute(path: '/home', builder: (_, _) => const HomeScreen())]),
          StatefulShellBranch(routes: [GoRoute(path: '/markets', builder: (_, _) => const MarketsScreen())]),
          StatefulShellBranch(routes: [
            GoRoute(path: '/trade', redirect: (_, s) => s.matchedLocation == '/trade' ? '/trade/BTC-INR' : null, routes: [
              GoRoute(path: ':symbol', builder: (_, s) => TradeScreen(symbol: s.pathParameters['symbol']!.toUpperCase())),
            ]),
          ]),
          StatefulShellBranch(routes: [GoRoute(path: '/p2p', builder: (_, s) => P2pScreen(initialSide: s.uri.queryParameters['side']))]),
          StatefulShellBranch(routes: [GoRoute(path: '/wallet', builder: (_, _) => const WalletScreen())]),
        ],
      ),

      // Full-screen pages pushed over the tabs.
      r('/notifications', (_) => const NotificationsScreen()),
      r('/kyc', (_) => const KycScreen()),
      r('/wallet/inr/deposit', (_) => const InrDepositScreen()),
      r('/wallet/inr/withdraw', (_) => const InrWithdrawScreen()),
      r('/wallet/:asset/deposit', (s) => CryptoDepositScreen(asset: s.pathParameters['asset']!.toUpperCase())),
      r('/wallet/:asset/withdraw', (s) => CryptoWithdrawScreen(asset: s.pathParameters['asset']!.toUpperCase())),
      r('/swap', (s) => SwapScreen(from: s.uri.queryParameters['from'], to: s.uri.queryParameters['to'])),
      r('/sell', (s) => SellScreen(asset: s.uri.queryParameters['asset'])),
      r('/sell/:id', (s) => SellReceiptScreen(id: s.pathParameters['id']!)),
      r('/p2p/offers/:id', (s) => P2pOfferScreen(id: s.pathParameters['id']!)),
      r('/p2p/orders', (_) => const P2pOrdersScreen()),
      r('/p2p/orders/:id', (s) => P2pOrderScreen(id: s.pathParameters['id']!)),
      r('/otc', (_) => const OtcScreen()),
      r('/history', (s) => HistoryScreen(initialTab: s.uri.queryParameters['tab'])),
      r('/account', (_) => const AccountScreen()),
      r('/account/security', (_) => const SecurityScreen()),
      r('/account/sessions', (_) => const SessionsScreen()),
      r('/account/payments', (_) => const BankUpiScreen()),
      r('/account/notifications', (_) => const NotificationSettingsScreen()),
      r('/account/close', (_) => const ClosureScreen()),
      r('/help', (_) => const HelpScreen()),
      r('/contact', (_) => const ContactScreen()),
      r('/faq', (_) => const FaqScreen()),
      r('/fees', (_) => const FeesScreen()),
      r('/announcements', (_) => const AnnouncementsScreen()),
      r('/announcements/:slug', (s) => AnnouncementScreen(slug: s.pathParameters['slug']!)),
      r('/news', (_) => const NewsScreen()),
      r('/news/:slug', (s) => NewsArticleScreen(slug: s.pathParameters['slug']!)),
    ],
  );
  ref.onDispose(router.dispose);
  return router;
});

class SplashScreen extends StatelessWidget {
  const SplashScreen({super.key});
  @override
  Widget build(BuildContext context) => const Scaffold(body: Center(child: BrandMark(size: 72)));
}
