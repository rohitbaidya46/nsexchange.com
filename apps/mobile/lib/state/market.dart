import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../api/generated/models.g.dart';
import 'providers.dart';

final assetsProvider = FutureProvider<List<Asset>>((ref) => ref.watch(apiProvider).getAssets());
final pairsProvider = FutureProvider<List<Pair>>((ref) => ref.watch(apiProvider).getPairs());

final pairProvider = Provider.family<Pair?, String>((ref, symbol) =>
    ref.watch(pairsProvider).value?.where((p) => p.symbol == symbol).firstOrNull);

/// Live tickers: REST snapshot first, then the "tickers" WebSocket channel.
final tickersProvider = StreamProvider<Map<String, Ticker>>((ref) async* {
  final api = ref.watch(apiProvider);
  final socket = ref.watch(marketSocketProvider);
  var map = {for (final t in await api.getTickers()) t.symbol: t};
  yield map;
  await for (final data in socket.channel('tickers')) {
    if (data is! List) continue;
    map = {...map, for (final t in data.cast<Map<String, dynamic>>().map(Ticker.fromJson)) t.symbol: t};
    yield map;
  }
});

final tickerProvider = Provider.family<Ticker?, String>((ref, symbol) => ref.watch(tickersProvider).value?[symbol]);

/// Live order book. Server messages are full snapshots, so each one replaces the last.
final bookProvider = StreamProvider.family<OrderBook, String>((ref, symbol) async* {
  final api = ref.watch(apiProvider);
  final socket = ref.watch(marketSocketProvider);
  yield await api.getOrderbookBySymbol(symbol);
  await for (final data in socket.channel('book:$symbol')) {
    if (data is Map<String, dynamic>) yield OrderBook.fromJson(data);
  }
});

/// Recent public trades, newest first, capped at 50.
final tradesProvider = StreamProvider.family<List<PublicTrade>, String>((ref, symbol) async* {
  final api = ref.watch(apiProvider);
  final socket = ref.watch(marketSocketProvider);
  var list = await api.getTradesBySymbol(symbol);
  yield list;
  await for (final data in socket.channel('trades:$symbol')) {
    if (data is! List) continue;
    final seen = list.map((t) => t.id).toSet();
    final fresh = data.cast<Map<String, dynamic>>().map(PublicTrade.fromJson).where((t) => !seen.contains(t.id));
    list = [...fresh, ...list].take(50).toList();
    yield list;
  }
});

final candlesProvider = FutureProvider.family<List<Candle>, (String, CandleInterval)>(
    (ref, a) => ref.watch(apiProvider).getCandlesBySymbol(a.$1, interval: a.$2));

final feesProvider = FutureProvider<FeeSchedule>((ref) => ref.watch(apiProvider).getFees());

// ------------------------------------------------------------------ private data

/// Favourite pair symbols. Kept locally when signed out, synced to the account when signed in.
class FavouritesNotifier extends AsyncNotifier<Set<String>> {
  static const _key = 'ns.favourites';
  @override
  Future<Set<String>> build() async {
    final user = ref.watch(userProvider);
    final local = ref.read(prefsProvider).getStringList(_key)?.toSet() ?? <String>{};
    if (user == null) return local;
    return (await ref.read(apiProvider).getFavourites()).toSet();
  }

  Future<void> toggle(String symbol) async {
    final cur = state.value ?? <String>{};
    final on = !cur.contains(symbol);
    final next = on ? {...cur, symbol} : ({...cur}..remove(symbol));
    state = AsyncData(next);
    if (ref.read(userProvider) == null) {
      await ref.read(prefsProvider).setStringList(_key, next.toList());
      return;
    }
    try {
      final api = ref.read(apiProvider);
      state = AsyncData((on ? await api.putFavouritesBySymbol(symbol) : await api.deleteFavouritesBySymbol(symbol)).toSet());
    } catch (_) {
      state = AsyncData(cur);
      rethrow;
    }
  }
}

final favouritesProvider = AsyncNotifierProvider<FavouritesNotifier, Set<String>>(FavouritesNotifier.new);

/// Wallet balances; refreshed by the "balances" channel.
final balancesProvider = StreamProvider<List<Balance>>((ref) async* {
  final user = ref.watch(userProvider);
  if (user == null) {
    yield const [];
    return;
  }
  final api = ref.watch(apiProvider);
  final socket = ref.watch(marketSocketProvider);
  yield await api.getWalletBalances();
  await for (final data in socket.channel('balances')) {
    if (data is List) yield data.cast<Map<String, dynamic>>().map(Balance.fromJson).toList();
  }
});

Balance? balanceOf(List<Balance>? list, String asset) => list?.where((b) => b.asset == asset).firstOrNull;

/// Open spot orders, kept in step with the "orders" channel.
final openOrdersProvider = StreamProvider<List<Order>>((ref) async* {
  final user = ref.watch(userProvider);
  if (user == null) {
    yield const [];
    return;
  }
  final api = ref.watch(apiProvider);
  final socket = ref.watch(marketSocketProvider);
  var list = await api.getOrdersOpen();
  yield list;
  await for (final data in socket.channel('orders')) {
    if (data is! Map<String, dynamic>) continue;
    final o = Order.fromJson(data);
    final open = o.status == OrderStatus.open || o.status == OrderStatus.partiallyFilled;
    list = [if (open) o, ...list.where((x) => x.id != o.id)];
    yield list;
  }
});

final orderHistoryProvider = FutureProvider<PageOrder>((ref) {
  ref.watch(openOrdersProvider); // refresh when orders change
  return ref.watch(apiProvider).getOrdersHistory();
});

/// Unread notifications count, bumped by the "notifications" channel.
final notificationsProvider = StreamProvider<List<AppNotification>>((ref) async* {
  final user = ref.watch(userProvider);
  if (user == null) {
    yield const [];
    return;
  }
  final api = ref.watch(apiProvider);
  final socket = ref.watch(marketSocketProvider);
  var list = (await api.getNotifications()).items;
  yield list;
  await for (final data in socket.channel('notifications')) {
    if (data is! Map<String, dynamic>) continue;
    final n = AppNotification.fromJson(data);
    list = [n, ...list.where((x) => x.id != n.id)];
    yield list;
  }
});

final unreadCountProvider = Provider<int>((ref) => ref.watch(notificationsProvider).value?.where((n) => !n.read).length ?? 0);
