import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../api/generated/models.g.dart';
import '../../state/market.dart';
import '../../theme/tokens.g.dart';
import '../../ui/app_shell.dart';
import '../../ui/common.dart';
import '../../ui/market_widgets.dart';

enum MarketSort { volume, change, price, name }

/// Sorting and filtering for the market list, unit-tested.
List<Pair> filterPairs(List<Pair> pairs, Map<String, Ticker> tickers,
    {String? quote, Set<String>? only, String query = '', MarketSort sort = MarketSort.volume, bool desc = true}) {
  final q = query.trim().toUpperCase();
  final list = pairs
      .where((p) => quote == null || p.quote.value == quote)
      .where((p) => only == null || only.contains(p.symbol))
      .where((p) => q.isEmpty || p.base.contains(q) || p.symbol.contains(q))
      .toList();
  double v(Pair p, double Function(Ticker) f) => tickers[p.symbol] == null ? 0 : f(tickers[p.symbol]!);
  int cmp(Pair a, Pair b) => switch (sort) {
        // Volume is in each pair's quote; compare INR volume across quotes via last price is unnecessary within one tab.
        MarketSort.volume => v(a, (t) => double.tryParse(t.volume24h) ?? 0).compareTo(v(b, (t) => double.tryParse(t.volume24h) ?? 0)),
        MarketSort.change => v(a, (t) => double.tryParse(t.change24h) ?? 0).compareTo(v(b, (t) => double.tryParse(t.change24h) ?? 0)),
        MarketSort.price => v(a, (t) => double.tryParse(t.last) ?? 0).compareTo(v(b, (t) => double.tryParse(t.last) ?? 0)),
        MarketSort.name => b.base.compareTo(a.base),
      };
  list.sort((a, b) => desc ? cmp(b, a) : cmp(a, b));
  return list;
}

class MarketsScreen extends ConsumerStatefulWidget {
  const MarketsScreen({super.key});
  @override
  ConsumerState<MarketsScreen> createState() => _MarketsScreenState();
}

class _MarketsScreenState extends ConsumerState<MarketsScreen> {
  final _search = TextEditingController();
  MarketSort _sort = MarketSort.volume;
  bool _desc = true;

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return DefaultTabController(
      length: 3,
      initialIndex: 1,
      child: Scaffold(
        appBar: AppBar(
          title: Text(l.navMarkets),
          actions: const [ShellActions()],
          bottom: TabBar(tabs: [Tab(text: l.marketsFavourites), Tab(text: l.marketsInr), Tab(text: l.marketsUsdt)]),
        ),
        body: Column(children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(NsSpace.s4, NsSpace.s3, NsSpace.s4, 0),
            child: Row(children: [
              Expanded(
                child: TextField(
                  controller: _search,
                  onChanged: (_) => setState(() {}),
                  textInputAction: TextInputAction.search,
                  decoration: InputDecoration(
                    hintText: l.searchCoins,
                    prefixIcon: const Icon(Icons.search_rounded),
                    isDense: true,
                    suffixIcon: _search.text.isEmpty ? null : IconButton(tooltip: l.close, icon: const Icon(Icons.close_rounded), onPressed: () => setState(_search.clear)),
                  ),
                ),
              ),
              const SizedBox(width: NsSpace.s2),
              PopupMenuButton<MarketSort>(
                tooltip: l.sortBy,
                icon: const Icon(Icons.sort_rounded),
                onSelected: (s) => setState(() {
                  if (s == _sort) {
                    _desc = !_desc;
                  } else {
                    _sort = s;
                    _desc = s != MarketSort.name;
                  }
                }),
                itemBuilder: (_) => [
                  for (final (s, label) in [(MarketSort.volume, l.sortVolume), (MarketSort.change, l.sortChange), (MarketSort.price, l.sortPrice), (MarketSort.name, l.sortName)])
                    CheckedPopupMenuItem(value: s, checked: s == _sort, child: Text(label)),
                ],
              ),
            ]),
          ),
          Expanded(
            child: TabBarView(children: [
              _MarketList(query: _search.text, sort: _sort, desc: _desc, favouritesOnly: true),
              _MarketList(query: _search.text, sort: _sort, desc: _desc, quote: 'INR'),
              _MarketList(query: _search.text, sort: _sort, desc: _desc, quote: 'USDT'),
            ]),
          ),
        ]),
      ),
    );
  }
}

class _MarketList extends ConsumerWidget {
  const _MarketList({required this.query, required this.sort, required this.desc, this.quote, this.favouritesOnly = false});
  final String query;
  final MarketSort sort;
  final bool desc;
  final String? quote;
  final bool favouritesOnly;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final pairs = ref.watch(pairsProvider);
    final tickers = ref.watch(tickersProvider).value ?? const {};
    final favs = ref.watch(favouritesProvider).value ?? const <String>{};
    return AsyncView(
      value: pairs,
      onRetry: () => ref.invalidate(pairsProvider),
      data: (all) {
        final list = filterPairs(all, tickers, quote: quote, only: favouritesOnly ? favs : null, query: query, sort: sort, desc: desc);
        if (list.isEmpty) {
          return EmptyState(
            icon: favouritesOnly ? Icons.star_outline_rounded : Icons.search_off_rounded,
            title: favouritesOnly && query.isEmpty ? l.noFavourites : l.noResults(query),
          );
        }
        return RefreshIndicator(
          onRefresh: () async {
            ref.invalidate(tickersProvider);
            await ref.read(pairsProvider.future);
          },
          child: ListView.separated(
            itemCount: list.length,
            separatorBuilder: (_, _) => const Divider(height: 1),
            itemBuilder: (context, i) {
              final p = list[i];
              return TickerTile(
                pair: p,
                ticker: tickers[p.symbol],
                favourite: favs.contains(p.symbol),
                onFavourite: () => guard(context, () => ref.read(favouritesProvider.notifier).toggle(p.symbol)),
                onTap: () => context.go('/trade/${p.symbol}'),
              );
            },
          ),
        );
      },
    );
  }
}
