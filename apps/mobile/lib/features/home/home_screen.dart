import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../api/generated/models.g.dart';
import '../../core/format.dart';
import '../../state/market.dart';
import '../../state/providers.dart';
import '../../theme/app_theme.dart';
import '../../theme/tokens.g.dart';
import '../../ui/app_shell.dart';
import '../../ui/common.dart';
import '../../ui/market_widgets.dart';
import '../markets/markets_screen.dart';

final announcementsProvider = FutureProvider<List<Announcement>>((ref) => ref.watch(apiProvider).getContentAnnouncements());

class _HideBalances extends Notifier<bool> {
  static const _key = 'ns.hide_balances';
  @override
  bool build() => ref.watch(prefsProvider).getBool(_key) ?? false;
  void toggle() {
    state = !state;
    ref.read(prefsProvider).setBool(_key, state);
  }
}

final hideBalancesProvider = NotifierProvider<_HideBalances, bool>(_HideBalances.new);

class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final user = ref.watch(userProvider);
    final env = ref.watch(envProvider);
    return Scaffold(
      appBar: AppBar(
        titleSpacing: NsSpace.s4,
        title: const Row(children: [BrandMark(size: 28), SizedBox(width: 10), Text('NS Exchange')]),
        actions: const [ShellActions()],
      ),
      body: RefreshIndicator(
        onRefresh: () async {
          ref.invalidate(tickersProvider);
          ref.invalidate(balancesProvider);
          ref.invalidate(announcementsProvider);
          if (user != null) await ref.read(sessionProvider.notifier).refresh();
        },
        child: ListView(padding: const EdgeInsets.all(NsSpace.s4), children: [
          Text(user == null ? l.homeGuest : l.homeGreeting((user.name ?? '').split(' ').first), style: context.text.titleLarge),
          const SizedBox(height: NsSpace.s3),
          if (user != null) const _PortfolioCard() else _GuestCard(),
          if (user != null && user.kycStatus != KycStatus.approved) ...[const SizedBox(height: NsSpace.s3), _KycBanner(status: user.kycStatus)],
          const SizedBox(height: NsSpace.s4),
          const _QuickActions(),
          const SizedBox(height: NsSpace.s4),
          const _PinnedAnnouncement(),
          const _TopMovers(),
          const SizedBox(height: NsSpace.s4),
          const _MarketPreview(),
          const SizedBox(height: NsSpace.s4),
          const RiskBanner(),
          LegalFooter(fiuRegNo: env.fiuRegNo),
        ]),
      ),
    );
  }
}

class _GuestCard extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return SectionCard(
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(l.loginRequiredBody),
        const SizedBox(height: NsSpace.s3),
        Row(children: [
          Expanded(child: FilledButton(onPressed: () => context.push('/signup'), child: Text(l.signup))),
          const SizedBox(width: NsSpace.s2),
          Expanded(child: OutlinedButton(onPressed: () => context.push('/login'), child: Text(l.login))),
        ]),
      ]),
    );
  }
}

class _KycBanner extends StatelessWidget {
  const _KycBanner({required this.status});
  final KycStatus status;
  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final pending = status == KycStatus.pending;
    return Notice(
      pending ? l.kycPendingBody : l.kycRequiredBody,
      title: pending ? null : l.kycRequiredTitle,
      kind: status == KycStatus.rejected ? NoticeKind.danger : NoticeKind.info,
      action: FilledButton.tonal(onPressed: () => context.push('/kyc'), child: Text(pending ? l.viewKyc : l.startKyc)),
    );
  }
}

class _PortfolioCard extends ConsumerWidget {
  const _PortfolioCard();
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final balances = ref.watch(balancesProvider);
    final hidden = ref.watch(hideBalancesProvider);
    final total = balances.value?.fold<double>(0, (s, b) => s + (double.tryParse(b.inrValue) ?? 0));
    return SectionCard(
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Expanded(child: Text(l.portfolioValue, style: context.text.bodyMedium?.copyWith(color: context.ns.mutedForeground))),
          IconButton(
            visualDensity: VisualDensity.compact,
            tooltip: hidden ? l.showBalances : l.hideBalances,
            icon: Icon(hidden ? Icons.visibility_off_outlined : Icons.visibility_outlined, size: 20),
            onPressed: () => ref.read(hideBalancesProvider.notifier).toggle(),
          ),
        ]),
        if (balances.hasError && !balances.hasValue)
          ErrorState(error: balances.error!, onRetry: () => ref.invalidate(balancesProvider))
        else
          Text(
            total == null ? '…' : (hidden ? '₹ ••••••' : Fmt.inr(total)),
            style: context.text.headlineMedium?.copyWith(fontWeight: FontWeight.w700, fontFeatures: const [FontFeature.tabularFigures()]),
          ),
        const SizedBox(height: NsSpace.s3),
        Row(children: [
          Expanded(child: FilledButton.icon(onPressed: () => context.go('/wallet'), icon: const Icon(Icons.south_west_rounded, size: 18), label: Text(l.deposit))),
          const SizedBox(width: NsSpace.s2),
          Expanded(child: OutlinedButton.icon(onPressed: () => context.go('/wallet'), icon: const Icon(Icons.north_east_rounded, size: 18), label: Text(l.withdraw))),
        ]),
      ]),
    );
  }
}

class _QuickActions extends StatelessWidget {
  const _QuickActions();
  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final items = [
      (Icons.swap_horiz_rounded, l.swap, () => context.push('/swap')),
      (Icons.account_balance_outlined, l.sellToBank, () => context.push('/sell')),
      (Icons.people_alt_outlined, l.navP2p, () => context.go('/p2p')),
      (Icons.business_center_outlined, l.otc, () => context.push('/otc')),
      (Icons.receipt_long_outlined, l.history, () => context.push('/history')),
      (Icons.campaign_outlined, l.announcements, () => context.push('/announcements')),
      (Icons.newspaper_outlined, l.news, () => context.push('/news')),
      (Icons.help_outline_rounded, l.help, () => context.push('/help')),
    ];
    return Semantics(
      container: true,
      label: l.quickActions,
      child: GridView.count(
        crossAxisCount: 4,
        shrinkWrap: true,
        physics: const NeverScrollableScrollPhysics(),
        mainAxisSpacing: NsSpace.s2,
        crossAxisSpacing: NsSpace.s2,
        childAspectRatio: 0.9,
        children: [
          for (final (icon, label, onTap) in items)
            InkWell(
              borderRadius: BorderRadius.circular(NsRadius.md),
              onTap: onTap,
              child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
                CircleAvatar(radius: 22, backgroundColor: context.colors.primary.withValues(alpha: 0.12), child: Icon(icon, color: context.colors.primary)),
                const SizedBox(height: NsSpace.s1),
                Text(label, style: context.text.labelSmall, textAlign: TextAlign.center, maxLines: 2, overflow: TextOverflow.ellipsis),
              ]),
            ),
        ],
      ),
    );
  }
}

class _PinnedAnnouncement extends ConsumerWidget {
  const _PinnedAnnouncement();
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final a = ref.watch(announcementsProvider).value?.where((x) => x.pinned).firstOrNull;
    if (a == null) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(bottom: NsSpace.s4),
      child: Card(
        child: ListTile(
          leading: const Icon(Icons.campaign_outlined),
          title: Text(a.title, maxLines: 2, overflow: TextOverflow.ellipsis),
          subtitle: Text(Fmt.date(a.publishedAt)),
          trailing: const Icon(Icons.chevron_right_rounded),
          onTap: () => context.push('/announcements/${a.slug}'),
        ),
      ),
    );
  }
}

class _TopMovers extends ConsumerWidget {
  const _TopMovers();
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final pairs = ref.watch(pairsProvider).value;
    final tickers = ref.watch(tickersProvider).value;
    if (pairs == null || tickers == null) return const SizedBox(height: 96, child: LoadingState());
    final movers = filterPairs(pairs, tickers, quote: 'INR', sort: MarketSort.change)
      ..sort((a, b) => (double.parse(tickers[b.symbol]?.change24h ?? '0').abs()).compareTo(double.parse(tickers[a.symbol]?.change24h ?? '0').abs()));
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Semantics(header: true, child: Text(context.l10n.topMovers, style: context.text.titleMedium)),
      const SizedBox(height: NsSpace.s2),
      SizedBox(
        height: 104,
        child: ListView.separated(
          scrollDirection: Axis.horizontal,
          itemCount: movers.take(6).length,
          separatorBuilder: (_, _) => const SizedBox(width: NsSpace.s2),
          itemBuilder: (context, i) {
            final p = movers[i];
            final t = tickers[p.symbol]!;
            return SizedBox(
              width: 140,
              child: Card(
                margin: EdgeInsets.zero,
                child: InkWell(
                  onTap: () => context.go('/trade/${p.symbol}'),
                  child: Padding(
                    padding: const EdgeInsets.all(NsSpace.s3),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Row(children: [AssetIcon(p.base, size: 20), const SizedBox(width: 6), Text(p.base, style: context.text.titleSmall)]),
                      const Spacer(),
                      Text(Fmt.price(t.last, 'INR'), style: context.text.bodyMedium, maxLines: 1, overflow: TextOverflow.fade, softWrap: false),
                      ChangeText(t.change24h, style: context.text.bodySmall),
                    ]),
                  ),
                ),
              ),
            );
          },
        ),
      ),
    ]);
  }
}

class _MarketPreview extends ConsumerWidget {
  const _MarketPreview();
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final tickers = ref.watch(tickersProvider).value ?? const {};
    return SectionCard(
      title: l.navMarkets,
      padding: const EdgeInsets.only(top: NsSpace.s4),
      trailing: TextButton(onPressed: () => context.go('/markets'), child: Text(l.seeMarkets)),
      child: AsyncView(
        value: ref.watch(pairsProvider),
        onRetry: () => ref.invalidate(pairsProvider),
        data: (pairs) => Column(children: [
          for (final p in filterPairs(pairs, tickers, quote: 'INR').take(5))
            TickerTile(pair: p, ticker: tickers[p.symbol], onTap: () => context.go('/trade/${p.symbol}')),
        ]),
      ),
    );
  }
}
