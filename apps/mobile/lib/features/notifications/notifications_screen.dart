import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../api/generated/models.g.dart';
import '../../core/format.dart';
import '../../state/market.dart';
import '../../state/providers.dart';
import '../../theme/app_theme.dart';
import '../../ui/common.dart';

IconData notificationIcon(NotificationType t) => switch (t) {
      NotificationType.depositCredited => Icons.south_west_rounded,
      NotificationType.orderFilled => Icons.check_circle_outline_rounded,
      NotificationType.swapDone => Icons.swap_horiz_rounded,
      NotificationType.sellPaid => Icons.account_balance_outlined,
      NotificationType.withdrawalSent => Icons.north_east_rounded,
      NotificationType.p2pUpdate => Icons.people_alt_outlined,
      NotificationType.kycUpdate => Icons.verified_user_outlined,
      NotificationType.securityAlert => Icons.shield_outlined,
      NotificationType.announcement => Icons.campaign_outlined,
    };

/// In-app notification centre. Push messages carry the same title/body; neither ever
/// contains OTPs, passwords or balances (the server writes them; the app only shows them).
class NotificationsScreen extends ConsumerWidget {
  const NotificationsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final unread = ref.watch(unreadCountProvider);
    return Scaffold(
      appBar: AppBar(
        title: Text(l.notificationsTitle),
        actions: [
          if (unread > 0)
            TextButton(
              onPressed: () async {
                await guard(context, () => ref.read(apiProvider).postNotificationsRead());
                ref.invalidate(notificationsProvider);
              },
              child: Text(l.markAllRead),
            ),
        ],
      ),
      body: AsyncView(
        value: ref.watch(notificationsProvider),
        onRetry: () => ref.invalidate(notificationsProvider),
        isEmpty: (x) => x.isEmpty,
        empty: EmptyState(title: l.noNotifications, icon: Icons.notifications_none_rounded),
        data: (list) => RefreshIndicator(
          onRefresh: () async => ref.invalidate(notificationsProvider),
          child: ListView.separated(
            itemCount: list.length,
            separatorBuilder: (_, _) => const Divider(height: 1),
            itemBuilder: (context, i) {
              final n = list[i];
              final security = n.type == NotificationType.securityAlert;
              return Semantics(
                label: n.read ? null : l.unread,
                child: ListTile(
                  leading: CircleAvatar(
                    backgroundColor: (security ? context.colors.error : context.colors.primary).withValues(alpha: 0.12),
                    child: Icon(notificationIcon(n.type), color: security ? context.colors.error : context.colors.primary),
                  ),
                  title: Text(n.title, style: TextStyle(fontWeight: n.read ? FontWeight.w400 : FontWeight.w700)),
                  subtitle: Text('${n.body}\n${Fmt.dateTime(n.at)}'),
                  isThreeLine: true,
                  trailing: n.read ? null : Icon(Icons.circle, size: 10, color: context.colors.primary),
                  onTap: n.link != null && n.link!.startsWith('/') ? () => context.push(n.link!) : null,
                ),
              );
            },
          ),
        ),
      ),
    );
  }
}
