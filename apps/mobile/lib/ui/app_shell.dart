import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../api/generated/models.g.dart';
import '../api/ws_client.dart';
import '../state/market.dart';
import '../state/providers.dart';
import '../theme/app_theme.dart';
import '../theme/tokens.g.dart';
import 'common.dart';

/// Bottom navigation for the five main tabs, plus the offline banner.
class AppShell extends ConsumerWidget {
  const AppShell({super.key, required this.shell});
  final StatefulNavigationShell shell;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    return Scaffold(
      body: Column(children: [
        const OfflineBanner(),
        Expanded(child: shell),
      ]),
      bottomNavigationBar: NavigationBar(
        selectedIndex: shell.currentIndex,
        onDestinationSelected: (i) => shell.goBranch(i, initialLocation: i == shell.currentIndex),
        destinations: [
          NavigationDestination(icon: const Icon(Icons.home_outlined), selectedIcon: const Icon(Icons.home_rounded), label: l.navHome),
          NavigationDestination(icon: const Icon(Icons.show_chart_rounded), label: l.navMarkets),
          NavigationDestination(icon: const Icon(Icons.swap_vert_rounded), label: l.navTrade),
          NavigationDestination(icon: const Icon(Icons.people_alt_outlined), selectedIcon: const Icon(Icons.people_alt_rounded), label: l.navP2p),
          NavigationDestination(icon: const Icon(Icons.account_balance_wallet_outlined), selectedIcon: const Icon(Icons.account_balance_wallet_rounded), label: l.navWallet),
        ],
      ),
    );
  }
}

/// Shown while the price stream is reconnecting.
class OfflineBanner extends ConsumerWidget {
  const OfflineBanner({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final status = ref.watch(wsStatusProvider).value;
    final socket = ref.watch(marketSocketProvider);
    final show = status == WsStatus.reconnecting && socket.attempts > 1;
    return AnimatedSize(
      duration: const Duration(milliseconds: 200),
      child: !show
          ? const SizedBox(width: double.infinity)
          : Semantics(
              liveRegion: true,
              child: Material(
                color: context.ns.warning,
                child: SafeArea(
                  bottom: false,
                  child: InkWell(
                    onTap: socket.retryNow,
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: NsSpace.s4, vertical: NsSpace.s2),
                      child: Row(children: [
                        Icon(Icons.wifi_off_rounded, size: 18, color: context.ns.onWarning),
                        const SizedBox(width: NsSpace.s2),
                        Expanded(child: Text(context.l10n.offlineBanner, style: TextStyle(color: context.ns.onWarning))),
                        Text(context.l10n.retry, style: TextStyle(color: context.ns.onWarning, fontWeight: FontWeight.w600)),
                      ]),
                    ),
                  ),
                ),
              ),
            ),
    );
  }
}

/// App bar actions on the main tabs: notifications (with unread badge) and account.
class ShellActions extends ConsumerWidget {
  const ShellActions({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(userProvider);
    final unread = ref.watch(unreadCountProvider);
    final l = context.l10n;
    if (user == null) {
      return Padding(
        padding: const EdgeInsets.only(right: NsSpace.s2),
        child: TextButton(onPressed: () => context.push('/login'), child: Text(l.login)),
      );
    }
    return Row(mainAxisSize: MainAxisSize.min, children: [
      IconButton(
        tooltip: unread > 0 ? '${l.notifications} ($unread)' : l.notifications,
        onPressed: () => context.push('/notifications'),
        icon: Badge(isLabelVisible: unread > 0, label: Text('$unread'), child: const Icon(Icons.notifications_none_rounded)),
      ),
      IconButton(tooltip: l.account, onPressed: () => context.push('/account'), icon: const Icon(Icons.person_outline_rounded)),
    ]);
  }
}

/// Card shown in place of a feature that needs login or KYC.
class GateCard extends ConsumerWidget {
  const GateCard({super.key});

  /// Null when the user may use KYC-gated features.
  static Widget? check(WidgetRef ref) {
    final user = ref.watch(userProvider);
    if (user == null || user.kycStatus != KycStatus.approved) return const GateCard();
    return null;
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final user = ref.watch(userProvider);
    if (user == null) {
      return EmptyState(
        icon: Icons.lock_outline_rounded,
        title: l.loginRequiredTitle,
        body: l.loginRequiredBody,
        action: Wrap(spacing: NsSpace.s2, children: [
          FilledButton(onPressed: () => context.push('/login'), child: Text(l.login)),
          OutlinedButton(onPressed: () => context.push('/signup'), child: Text(l.signup)),
        ]),
      );
    }
    final pending = user.kycStatus == KycStatus.pending;
    return EmptyState(
      icon: Icons.verified_user_outlined,
      title: l.kycRequiredTitle,
      body: pending ? l.kycPendingBody : l.kycRequiredBody,
      action: FilledButton(onPressed: () => context.push('/kyc'), child: Text(pending ? l.viewKyc : l.startKyc)),
    );
  }
}
