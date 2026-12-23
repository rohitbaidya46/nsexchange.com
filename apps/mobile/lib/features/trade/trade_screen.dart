import 'package:clock/clock.dart' as clk;
import 'dart:math' as math;

import 'package:fl_chart/fl_chart.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../api/generated/models.g.dart';
import '../../core/format.dart';
import '../../l10n/gen/app_localizations.dart';
import '../../state/market.dart';
import '../../state/providers.dart';
import '../../theme/app_theme.dart';
import '../../theme/tokens.g.dart';
import '../../ui/app_shell.dart';
import '../../ui/common.dart';
import '../../ui/market_widgets.dart';
import 'order_math.dart';

class TradeScreen extends ConsumerWidget {
  const TradeScreen({super.key, required this.symbol});
  final String symbol;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final pairs = ref.watch(pairsProvider);
    return AsyncView(
      value: pairs,
      loading: const Scaffold(body: LoadingState()),
      onRetry: () => ref.invalidate(pairsProvider),
      data: (all) {
        final pair = all.where((p) => p.symbol == symbol).firstOrNull;
        if (pair == null) return Scaffold(appBar: AppBar(), body: EmptyState(title: l.noResults(symbol)));
        return Scaffold(
          appBar: AppBar(
            title: InkWell(
              onTap: () => _pickPair(context, all),
              child: Semantics(
                button: true,
                label: '${l.selectPair}: ${pair.base}/${pair.quote.value}',
                excludeSemantics: true,
                child: Row(mainAxisSize: MainAxisSize.min, children: [
                  Text('${pair.base}/${pair.quote.value}'),
                  const Icon(Icons.arrow_drop_down_rounded),
                ]),
              ),
            ),
            actions: [_FavButton(symbol: symbol), const ShellActions()],
          ),
          body: DefaultTabController(
            length: 2,
            child: NestedScrollView(
              headerSliverBuilder: (_, _) => [
                SliverToBoxAdapter(child: _Header(pair: pair)),
                SliverToBoxAdapter(child: _Chart(pair: pair)),
                SliverToBoxAdapter(child: _BookAndTrades(pair: pair)),
                SliverToBoxAdapter(child: Padding(padding: const EdgeInsets.all(NsSpace.s4), child: OrderForm(pair: pair))),
                SliverToBoxAdapter(child: TabBar(tabs: [Tab(text: l.openOrders), Tab(text: l.orderHistory)])),
              ],
              body: TabBarView(children: [_OpenOrders(symbol: symbol), _History(symbol: symbol)]),
            ),
          ),
        );
      },
    );
  }

  void _pickPair(BuildContext context, List<Pair> pairs) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (c) => Consumer(builder: (c, ref, _) {
        final tickers = ref.watch(tickersProvider).value ?? const {};
        return DraggableScrollableSheet(
          expand: false,
          initialChildSize: 0.7,
          builder: (c, scroll) => ListView(controller: scroll, children: [
            Padding(padding: const EdgeInsets.all(NsSpace.s4), child: Text(c.l10n.selectPair, style: c.text.titleMedium)),
            for (final p in pairs)
              TickerTile(pair: p, ticker: tickers[p.symbol], onTap: () {
                Navigator.pop(c);
                context.go('/trade/${p.symbol}');
              }),
          ]),
        );
      }),
    );
  }
}

class _FavButton extends ConsumerWidget {
  const _FavButton({required this.symbol});
  final String symbol;
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final on = ref.watch(favouritesProvider).value?.contains(symbol) ?? false;
    return IconButton(
      tooltip: on ? context.l10n.removeFavourite(symbol) : context.l10n.addFavourite(symbol),
      icon: Icon(on ? Icons.star_rounded : Icons.star_outline_rounded, color: on ? context.ns.gold : null),
      onPressed: () => guard(context, () => ref.read(favouritesProvider.notifier).toggle(symbol)),
    );
  }
}

class _Header extends ConsumerWidget {
  const _Header({required this.pair});
  final Pair pair;
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final t = ref.watch(tickerProvider(pair.symbol));
    final q = pair.quote.value;
    final d = pair.priceDecimals.toInt();
    if (t == null) return const SizedBox(height: 72, child: LoadingState());
    Widget stat(String label, String v) => Expanded(
          child: MergeSemantics(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(label, style: context.text.labelSmall?.copyWith(color: context.ns.mutedForeground)),
              Text(v, style: context.text.bodySmall, maxLines: 1, overflow: TextOverflow.fade, softWrap: false),
            ]),
          ),
        );
    return Padding(
      padding: const EdgeInsets.fromLTRB(NsSpace.s4, NsSpace.s2, NsSpace.s4, 0),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
          Flexible(
            child: Semantics(
              liveRegion: false,
              label: l.lastPrice,
              // Scales down for large BTC prices on narrow phones and large text sizes.
              child: FittedBox(
                fit: BoxFit.scaleDown,
                alignment: Alignment.centerLeft,
                child: Text(Fmt.price(t.last, q, decimals: d), style: context.text.headlineSmall?.copyWith(fontWeight: FontWeight.w700, color: context.ns.change(double.tryParse(t.change24h) ?? 0), fontFeatures: const [FontFeature.tabularFigures()])),
              ),
            ),
          ),
          const SizedBox(width: NsSpace.s2),
          ChangeText(t.change24h),
        ]),
        const SizedBox(height: NsSpace.s2),
        Row(children: [
          stat(l.high24h, Fmt.price(t.high24h, q, decimals: d)),
          stat(l.low24h, Fmt.price(t.low24h, q, decimals: d)),
          stat(l.volume24h, q == 'INR' ? Fmt.inrCompact(t.volume24h) : Fmt.grouped(t.volume24h, 0)),
        ]),
      ]),
    );
  }
}

// ------------------------------------------------------------------ chart

class _Chart extends ConsumerStatefulWidget {
  const _Chart({required this.pair});
  final Pair pair;
  @override
  ConsumerState<_Chart> createState() => _ChartState();
}

class _ChartState extends ConsumerState<_Chart> {
  CandleInterval _interval = CandleInterval.v1h;

  @override
  Widget build(BuildContext context) {
    final candles = ref.watch(candlesProvider((widget.pair.symbol, _interval)));
    final last = double.tryParse(ref.watch(tickerProvider(widget.pair.symbol))?.last ?? '');
    return Column(children: [
      SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: NsSpace.s4, vertical: NsSpace.s2),
        child: Row(children: [
          for (final i in CandleInterval.values)
            Padding(
              padding: const EdgeInsets.only(right: NsSpace.s1),
              child: ChoiceChip(label: Text(i.value), selected: i == _interval, onSelected: (_) => setState(() => _interval = i)),
            ),
        ]),
      ),
      SizedBox(
        height: 220,
        child: AsyncView(
          value: candles,
          onRetry: () => ref.invalidate(candlesProvider((widget.pair.symbol, _interval))),
          data: (list) => list.isEmpty
              ? EmptyState(title: context.l10n.chartUnavailable)
              : Semantics(
                  label: '${context.l10n.chart} ${widget.pair.base}/${widget.pair.quote.value} ${_interval.value}',
                  child: ExcludeSemantics(child: _Candles(candles: list.length > 80 ? list.sublist(list.length - 80) : list, last: last)),
                ),
        ),
      ),
    ]);
  }
}

class _Candles extends StatelessWidget {
  const _Candles({required this.candles, this.last});
  final List<Candle> candles;
  final double? last;

  @override
  Widget build(BuildContext context) {
    final spots = <CandlestickSpot>[];
    for (var i = 0; i < candles.length; i++) {
      final c = candles[i];
      final close = i == candles.length - 1 && last != null ? last! : c.close.toDouble();
      spots.add(CandlestickSpot(
        x: i.toDouble(),
        open: c.open.toDouble(),
        high: math.max(c.high.toDouble(), close),
        low: math.min(c.low.toDouble(), close),
        close: close,
      ));
    }
    final lo = spots.map((s) => s.low).reduce(math.min);
    final hi = spots.map((s) => s.high).reduce(math.max);
    final pad = (hi - lo) * 0.06;
    final up = context.ns.up, down = context.ns.down;
    final labelStyle = context.text.labelSmall?.copyWith(color: context.ns.mutedForeground);
    return Padding(
      padding: const EdgeInsets.fromLTRB(NsSpace.s2, 0, NsSpace.s2, NsSpace.s2),
      child: CandlestickChart(
        CandlestickChartData(
          candlestickSpots: spots,
          minY: lo - pad,
          maxY: hi + pad,
          minX: -1,
          maxX: spots.length.toDouble(),
          borderData: FlBorderData(show: false),
          gridData: FlGridData(
            drawVerticalLine: false,
            getDrawingHorizontalLine: (_) => FlLine(color: context.ns.border, strokeWidth: 0.5),
          ),
          titlesData: FlTitlesData(
            topTitles: const AxisTitles(),
            leftTitles: const AxisTitles(),
            bottomTitles: const AxisTitles(),
            rightTitles: AxisTitles(
              sideTitles: SideTitles(
                showTitles: true,
                reservedSize: 64,
                getTitlesWidget: (v, meta) => SideTitleWidget(meta: meta, child: Text(Fmt.grouped(v, v >= 100 ? 0 : 4), style: labelStyle)),
              ),
            ),
          ),
          candlestickTouchData: CandlestickTouchData(enabled: true),
          candlestickPainter: DefaultCandlestickPainter(
            candlestickStyleProvider: (spot, _) {
              final c = spot.close >= spot.open ? up : down;
              return CandlestickStyle(lineColor: c, lineWidth: 1, bodyStrokeColor: c, bodyStrokeWidth: 1, bodyFillColor: c, bodyWidth: 3, bodyRadius: 0);
            },
          ),
        ),
      ),
    );
  }
}

// ------------------------------------------------------------------ order book & trades

class _BookAndTrades extends StatefulWidget {
  const _BookAndTrades({required this.pair});
  final Pair pair;
  @override
  State<_BookAndTrades> createState() => _BookAndTradesState();
}

class _BookAndTradesState extends State<_BookAndTrades> {
  int _tab = 0;
  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Column(children: [
      Padding(
        padding: const EdgeInsets.symmetric(horizontal: NsSpace.s4),
        child: SegmentedButton<int>(
          segments: [ButtonSegment(value: 0, label: Text(l.orderBook)), ButtonSegment(value: 1, label: Text(l.recentTrades))],
          selected: {_tab},
          onSelectionChanged: (s) => setState(() => _tab = s.first),
        ),
      ),
      SizedBox(height: 300, child: _tab == 0 ? OrderBookView(pair: widget.pair) : _TradesView(pair: widget.pair)),
    ]);
  }
}

/// Bids and asks side by side, each row shaded by its share of the cumulative depth.
class OrderBookView extends ConsumerWidget {
  const OrderBookView({super.key, required this.pair, this.rows = 12});
  final Pair pair;
  final int rows;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final book = ref.watch(bookProvider(pair.symbol));
    final q = pair.quote.value;
    final pd = pair.priceDecimals.toInt(), qd = pair.qtyDecimals.toInt();
    return AsyncView(
      value: book,
      onRetry: () => ref.invalidate(bookProvider(pair.symbol)),
      data: (b) {
        final bids = b.bids.take(rows).toList(), asks = b.asks.take(rows).toList();
        final cumB = cumulative(bids), cumA = cumulative(asks);
        final maxCum = math.max(cumB.isEmpty ? 0.0 : cumB.last, cumA.isEmpty ? 0.0 : cumA.last);
        final bestBid = bids.isEmpty ? null : double.tryParse(bids.first.price);
        final bestAsk = asks.isEmpty ? null : double.tryParse(asks.first.price);
        Widget row(BookLevel lv, double cum, bool bid) {
          final frac = maxCum == 0 ? 0.0 : cum / maxCum;
          final color = bid ? context.ns.up : context.ns.down;
          final price = Fmt.price(lv.price, q, decimals: pd), qty = Fmt.grouped(lv.qty, qd);
          return Semantics(
            label: l.depthA11y(bid ? l.bids : l.asks, qty, price),
            excludeSemantics: true,
            child: SizedBox(
              height: 20,
              child: Stack(children: [
                Align(
                  alignment: bid ? Alignment.centerRight : Alignment.centerLeft,
                  child: FractionallySizedBox(widthFactor: frac, child: Container(color: color.withValues(alpha: 0.14))),
                ),
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: NsSpace.s2),
                  child: Row(children: bid
                      ? [Expanded(child: Text(qty, style: _mono(context))), Text(price, style: _mono(context)?.copyWith(color: color))]
                      : [Text(price, style: _mono(context)?.copyWith(color: color)), Expanded(child: Text(qty, style: _mono(context), textAlign: TextAlign.end))]),
                ),
              ]),
            ),
          );
        }

        return Column(children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: NsSpace.s4, vertical: NsSpace.s2),
            child: Row(children: [
              Expanded(child: Text(l.bids, style: context.text.labelSmall?.copyWith(color: context.ns.up))),
              if (bestBid != null && bestAsk != null)
                Text('${l.spread} ${Fmt.price(bestAsk - bestBid, q, decimals: pd)} (${Fmt.pct((bestAsk - bestBid) / bestAsk * 100, sign: false)})', style: context.text.labelSmall),
              Expanded(child: Text(l.asks, style: context.text.labelSmall?.copyWith(color: context.ns.down), textAlign: TextAlign.end)),
            ]),
          ),
          Expanded(
            child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Expanded(child: Column(children: [for (var i = 0; i < bids.length; i++) row(bids[i], cumB[i], true)])),
              const SizedBox(width: 2),
              Expanded(child: Column(children: [for (var i = 0; i < asks.length; i++) row(asks[i], cumA[i], false)])),
            ]),
          ),
        ]);
      },
    );
  }
}

TextStyle? _mono(BuildContext context) => context.text.bodySmall?.copyWith(fontFeatures: const [FontFeature.tabularFigures()]);

class _TradesView extends ConsumerWidget {
  const _TradesView({required this.pair});
  final Pair pair;
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final trades = ref.watch(tradesProvider(pair.symbol));
    return AsyncView(
      value: trades,
      onRetry: () => ref.invalidate(tradesProvider(pair.symbol)),
      isEmpty: (t) => t.isEmpty,
      data: (list) => Column(children: [
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: NsSpace.s4, vertical: NsSpace.s2),
          child: Row(children: [
            Expanded(child: Text(l.price, style: context.text.labelSmall)),
            Expanded(child: Text(l.amount, style: context.text.labelSmall, textAlign: TextAlign.end)),
            Expanded(child: Text(l.time, style: context.text.labelSmall, textAlign: TextAlign.end)),
          ]),
        ),
        Expanded(
          child: ListView.builder(
            itemCount: math.min(list.length, 30),
            itemBuilder: (_, i) {
              final t = list[i];
              return Padding(
                padding: const EdgeInsets.symmetric(horizontal: NsSpace.s4, vertical: 2),
                child: Row(children: [
                  Expanded(child: Text(Fmt.price(t.price, pair.quote.value, decimals: pair.priceDecimals.toInt()), style: _mono(context)?.copyWith(color: t.side == Side.buy ? context.ns.up : context.ns.down))),
                  Expanded(child: Text(Fmt.grouped(t.qty, pair.qtyDecimals.toInt()), style: _mono(context), textAlign: TextAlign.end)),
                  Expanded(child: Text(Fmt.time(t.ts, seconds: true), style: _mono(context), textAlign: TextAlign.end)),
                ]),
              );
            },
          ),
        ),
      ]),
    );
  }
}

// ------------------------------------------------------------------ order form

class OrderForm extends ConsumerStatefulWidget {
  const OrderForm({super.key, required this.pair});
  final Pair pair;
  @override
  ConsumerState<OrderForm> createState() => _OrderFormState();
}

class _OrderFormState extends ConsumerState<OrderForm> {
  Side _side = Side.buy;
  OrderType _type = OrderType.limit;
  final _price = TextEditingController();
  final _stop = TextEditingController();
  final _qty = TextEditingController();
  double _pct = 0;
  bool _busy = false;
  Map<String, String> _errors = {};

  Pair get pair => widget.pair;

  @override
  void didUpdateWidget(OrderForm old) {
    super.didUpdateWidget(old);
    if (old.pair.symbol != pair.symbol) {
      _price.clear();
      _stop.clear();
      _qty.clear();
      _pct = 0;
    }
  }

  @override
  void dispose() {
    _price.dispose();
    _stop.dispose();
    _qty.dispose();
    super.dispose();
  }

  double? get _lastPrice => double.tryParse(ref.read(tickerProvider(pair.symbol))?.last ?? '');

  double? _effPrice() => _type == OrderType.market ? _lastPrice : double.tryParse(_price.text);

  void _applyPct(double pct) {
    final balances = ref.read(balancesProvider).value;
    final asset = _side == Side.buy ? pair.quote.value : pair.base;
    final avail = double.tryParse(balanceOf(balances, asset)?.available ?? '') ?? 0;
    final price = _effPrice();
    final fees = ref.read(feesProvider).value;
    final qty = qtyForPercent(side: _side, available: avail, price: price, pct: pct, takerRate: takerRate(fees), gstRate: double.tryParse(fees?.gstRate ?? '') ?? 0.18);
    setState(() {
      _pct = pct;
      _qty.text = qty <= 0 ? '' : floorTo(qty, pair.qtyDecimals.toInt()).toStringAsFixed(pair.qtyDecimals.toInt());
    });
  }

  Future<void> _submit() async {
    final l = context.l10n;
    final qty = double.tryParse(_qty.text);
    final price = _effPrice();
    final balances = ref.read(balancesProvider).value;
    final fees = ref.read(feesProvider).value;
    final est = estimateOrder(side: _side, qty: qty ?? 0, price: price ?? 0, takerRate: takerRate(fees), gstRate: double.tryParse(fees?.gstRate ?? '') ?? 0.18, tdsRate: double.tryParse(fees?.tdsRate ?? '') ?? 0.01);
    final spendAsset = _side == Side.buy ? pair.quote.value : pair.base;
    final avail = double.tryParse(balanceOf(balances, spendAsset)?.available ?? '') ?? 0;
    final minQty = double.tryParse(pair.minQty) ?? 0, minNotional = double.tryParse(pair.minNotional) ?? 0;
    setState(() {
      _errors = {
        if (_type != OrderType.market && !(price != null && price > 0)) 'price': l.errPrice,
        if (_type == OrderType.stopLimit && !((double.tryParse(_stop.text) ?? 0) > 0)) 'stop': l.errPrice,
        if (!(qty != null && qty > 0)) 'qty': l.errAmount
        else if (qty < minQty) 'qty': l.errMinQty(Fmt.asset(minQty, pair.base))
        else if (price != null && qty * price < minNotional) 'qty': l.errMinNotional(Fmt.price(minNotional, pair.quote.value))
        else if ((_side == Side.buy ? est.spend : qty) > avail) 'qty': l.errInsufficient(spendAsset),
      };
    });
    if (_errors.isNotEmpty) return;
    final ok = await _confirm(est, qty!, price);
    if (ok != true || !mounted) return;
    setState(() => _busy = true);
    final order = await guard(context, () => ref.read(apiProvider).postOrders(
          body: PlaceOrderRequest(
            symbol: pair.symbol,
            side: _side,
            type: _type,
            price: _type == OrderType.market ? null : _price.text.trim(),
            stopPrice: _type == OrderType.stopLimit ? _stop.text.trim() : null,
            qty: _qty.text.trim(),
            clientOrderId: 'm${clk.clock.now().microsecondsSinceEpoch}',
          ),
        ));
    if (!mounted) return;
    setState(() => _busy = false);
    if (order != null) {
      HapticFeedback.mediumImpact();
      toast(context, order.status == OrderStatus.filled ? l.orderFilled : l.orderPlaced);
      _qty.clear();
      _pct = 0;
      ref.invalidate(balancesProvider);
      ref.invalidate(openOrdersProvider);
    }
  }

  Future<bool?> _confirm(OrderEstimate est, double qty, double? price) {
    final l = context.l10n;
    final q = pair.quote.value;
    final fees = ref.read(feesProvider).value;
    return showModalBottomSheet<bool>(
      context: context,
      // The sell summary (TDS note + risk warning) is taller than the default half-height sheet.
      isScrollControlled: true,
      showDragHandle: true,
      builder: (c) => SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(NsSpace.s4, 0, NsSpace.s4, NsSpace.s4),
          child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text(l.confirmOrderTitle, style: c.text.titleLarge),
            const SizedBox(height: NsSpace.s3),
            KeyValueRow(l.side, _side == Side.buy ? l.buy : l.sell, valueColor: _side == Side.buy ? c.ns.up : c.ns.down),
            KeyValueRow(l.type, _typeLabel(l, _type)),
            if (_type == OrderType.stopLimit) KeyValueRow(l.stopPrice, Fmt.price(_stop.text, q)),
            KeyValueRow(l.price, _type == OrderType.market ? l.marketPriceHint : Fmt.price(price, q, decimals: pair.priceDecimals.toInt())),
            KeyValueRow(l.amount, Fmt.asset(qty, pair.base, decimals: pair.qtyDecimals.toInt())),
            KeyValueRow(l.estFee(Fmt.pct(takerRate(fees) * 100, sign: false)), Fmt.price(est.fee, q)),
            KeyValueRow(l.gstOnFee, Fmt.price(est.gst, q)),
            if (_side == Side.sell) KeyValueRow(l.tdsEstimated, Fmt.price(est.tds, q)),
            const Divider(),
            KeyValueRow(_side == Side.buy ? l.total : l.youReceiveEst, Fmt.price(_side == Side.buy ? est.spend : est.receive, q), emphasis: true),
            if (_side == Side.sell) ...[const SizedBox(height: NsSpace.s2), Notice(l.tdsNote)],
            const SizedBox(height: NsSpace.s3),
            const RiskBanner(compact: true),
            const SizedBox(height: NsSpace.s3),
            FilledButton(
              style: FilledButton.styleFrom(backgroundColor: _side == Side.buy ? c.ns.up : c.ns.down, foregroundColor: Colors.white),
              onPressed: () => Navigator.pop(c, true),
              child: Text(_side == Side.buy ? l.buyAsset(pair.base) : l.sellAsset(pair.base)),
            ),
            TextButton(onPressed: () => Navigator.pop(c, false), child: Text(l.cancel)),
          ]),
        ),
      ),
    );
  }

  static String _typeLabel(L10n l, OrderType t) => switch (t) {
        OrderType.limit => l.limit,
        OrderType.market => l.market,
        OrderType.stopLimit => l.stopLimit,
      };

  /// Prefill the limit price once with the last trade price; never overwrite what the user typed.
  bool _pricePrefilled = false;
  void _prefillPrice() {
    if (_pricePrefilled || _price.text.isNotEmpty) return;
    final last = _lastPrice;
    if (last == null) return;
    _pricePrefilled = true;
    _price.text = last.toStringAsFixed(pair.priceDecimals.toInt());
  }

  @override
  Widget build(BuildContext context) {
    _prefillPrice();
    ref.listen(tickerProvider(pair.symbol), (_, _) {
      if (!_pricePrefilled) setState(_prefillPrice);
    });
    final l = context.l10n;
    final user = ref.watch(userProvider);
    final gate = GateCard.check(ref);
    final q = pair.quote.value;
    final balances = ref.watch(balancesProvider).value;
    final fees = ref.watch(feesProvider).value;
    final spendAsset = _side == Side.buy ? q : pair.base;
    final avail = balanceOf(balances, spendAsset)?.available;
    final qty = double.tryParse(_qty.text) ?? 0;
    final price = _effPrice() ?? 0;
    final est = estimateOrder(side: _side, qty: qty, price: price, takerRate: takerRate(fees), gstRate: double.tryParse(fees?.gstRate ?? '') ?? 0.18, tdsRate: double.tryParse(fees?.tdsRate ?? '') ?? 0.01);
    final color = _side == Side.buy ? context.ns.up : context.ns.down;
    final numberFormatter = [FilteringTextInputFormatter.allow(RegExp(r'^\d*\.?\d*'))];

    return SectionCard(
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        SegmentedButton<Side>(
          segments: [ButtonSegment(value: Side.buy, label: Text(l.buy)), ButtonSegment(value: Side.sell, label: Text(l.sell))],
          selected: {_side},
          style: SegmentedButton.styleFrom(selectedBackgroundColor: color.withValues(alpha: 0.2), selectedForegroundColor: color),
          onSelectionChanged: (s) => setState(() {
            _side = s.first;
            _pct = 0;
            _qty.clear();
          }),
        ),
        const SizedBox(height: NsSpace.s3),
        Wrap(spacing: NsSpace.s2, children: [
          for (final t in OrderType.values)
            ChoiceChip(label: Text(_typeLabel(l, t)), selected: _type == t, onSelected: (_) => setState(() => _type = t)),
        ]),
        const SizedBox(height: NsSpace.s3),
        if (gate != null && user == null)
          gate
        else ...[
          if (_type == OrderType.stopLimit) ...[
            TextField(
              controller: _stop,
              keyboardType: const TextInputType.numberWithOptions(decimal: true),
              inputFormatters: numberFormatter,
              decoration: InputDecoration(labelText: l.stopPrice, suffixText: q, errorText: _errors['stop']),
            ),
            const SizedBox(height: NsSpace.s3),
          ],
          if (_type == OrderType.market)
            InputDecorator(decoration: InputDecoration(labelText: l.price, suffixText: q), child: Text(l.marketPriceHint))
          else
            TextField(
              controller: _price,
              keyboardType: const TextInputType.numberWithOptions(decimal: true),
              inputFormatters: numberFormatter,
              onChanged: (_) => setState(() {}),
              decoration: InputDecoration(
                labelText: _type == OrderType.stopLimit ? l.limitPrice : l.price,
                suffixText: q,
                errorText: _errors['price'],
                suffixIcon: IconButton(
                  tooltip: l.lastPrice,
                  icon: const Icon(Icons.my_location_rounded, size: 18),
                  onPressed: () => setState(() => _price.text = (_lastPrice ?? 0).toStringAsFixed(pair.priceDecimals.toInt())),
                ),
              ),
            ),
          const SizedBox(height: NsSpace.s3),
          TextField(
            controller: _qty,
            keyboardType: const TextInputType.numberWithOptions(decimal: true),
            inputFormatters: numberFormatter,
            onChanged: (_) => setState(() => _pct = 0),
            decoration: InputDecoration(labelText: l.quantity(pair.base), suffixText: pair.base, errorText: _errors['qty']),
          ),
          Semantics(
            value: l.percentOfBalance('${_pct.round()}'),
            child: Slider(
              value: _pct,
              max: 100,
              divisions: 4,
              label: '${_pct.round()}%',
              onChanged: user == null ? null : _applyPct,
            ),
          ),
          Row(children: [
            Expanded(child: Text('${l.available}: ${avail == null ? '—' : Fmt.asset(avail, spendAsset)}', style: context.text.bodySmall)),
            if (qty > 0 && price > 0) Text('≈ ${Fmt.price(qty * price, q)}', style: context.text.bodySmall),
          ]),
          if (qty > 0 && price > 0) ...[
            const SizedBox(height: NsSpace.s2),
            KeyValueRow(l.estFee(Fmt.pct(takerRate(fees) * 100, sign: false)), '${Fmt.price(est.fee, q)} + ${Fmt.price(est.gst, q)} GST'),
            if (_side == Side.sell) KeyValueRow(l.tdsEstimated, Fmt.price(est.tds, q)),
          ],
          const SizedBox(height: NsSpace.s3),
          if (gate != null)
            gate
          else
            FilledButton(
              style: FilledButton.styleFrom(backgroundColor: color, foregroundColor: Colors.white, minimumSize: const Size.fromHeight(48)),
              onPressed: _busy ? null : _submit,
              child: _busy
                  ? const SizedBox.square(dimension: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                  : Text(_side == Side.buy ? l.buyAsset(pair.base) : l.sellAsset(pair.base)),
            ),
        ],
      ]),
    );
  }
}

// ------------------------------------------------------------------ orders

String orderStatusLabel(BuildContext context, OrderStatus s) {
  final l = context.l10n;
  return switch (s) {
    OrderStatus.open => l.statusOpen,
    OrderStatus.partiallyFilled => l.statusPartial,
    OrderStatus.filled => l.statusFilled,
    OrderStatus.cancelled => l.statusCancelled,
    OrderStatus.rejected => l.statusRejected,
    OrderStatus.triggered => l.statusTriggered,
  };
}

class OrderTile extends StatelessWidget {
  const OrderTile({super.key, required this.order, this.onCancel});
  final Order order;
  final VoidCallback? onCancel;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final o = order;
    final quote = o.symbol.split('-').last;
    final base = o.symbol.split('-').first;
    final buy = o.side == Side.buy;
    final price = o.price ?? o.avgPrice;
    return ListTile(
      title: Text.rich(TextSpan(children: [
        TextSpan(text: buy ? l.buy : l.sell, style: TextStyle(color: buy ? context.ns.up : context.ns.down, fontWeight: FontWeight.w600)),
        TextSpan(text: '  ${o.symbol.replaceAll('-', '/')}  ·  ${orderTypeLabel(context, o.type)}'),
      ])),
      subtitle: Text('${Fmt.asset(o.filledQty, base, symbol: false)} / ${Fmt.asset(o.qty, base)} @ ${price == null ? l.market : Fmt.price(price, quote)}\n${Fmt.dateTime(o.createdAt)}'),
      isThreeLine: true,
      trailing: onCancel == null
          ? StatusChip(orderStatusLabel(context, o.status), color: o.status == OrderStatus.filled ? context.ns.up : null)
          : IconButton(
              tooltip: l.cancelOrderA11y(buy ? l.buy : l.sell, Fmt.asset(o.qty, base), price == null ? l.market : Fmt.price(price, quote)),
              icon: const Icon(Icons.close_rounded),
              onPressed: onCancel,
            ),
    );
  }
}

String orderTypeLabel(BuildContext context, OrderType t) => _OrderFormState._typeLabel(context.l10n, t);

class _OpenOrders extends ConsumerWidget {
  const _OpenOrders({required this.symbol});
  final String symbol;
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    if (ref.watch(userProvider) == null) return const SizedBox.shrink();
    return AsyncView(
      value: ref.watch(openOrdersProvider),
      onRetry: () => ref.invalidate(openOrdersProvider),
      data: (all) {
        final list = all.where((o) => o.symbol == symbol).toList();
        if (list.isEmpty) return EmptyState(title: l.noOpenOrders, icon: Icons.receipt_long_outlined);
        return ListView(children: [
          for (final o in list)
            OrderTile(
              order: o,
              onCancel: () async {
                final r = await guard(context, () => ref.read(apiProvider).deleteOrdersById(o.id));
                if (r != null && context.mounted) {
                  toast(context, l.orderCancelled);
                  ref.invalidate(openOrdersProvider);
                  ref.invalidate(balancesProvider);
                }
              },
            ),
        ]);
      },
    );
  }
}

class _History extends ConsumerWidget {
  const _History({required this.symbol});
  final String symbol;
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    if (ref.watch(userProvider) == null) return const SizedBox.shrink();
    return AsyncView(
      value: ref.watch(orderHistoryProvider),
      onRetry: () => ref.invalidate(orderHistoryProvider),
      data: (page) {
        final list = page.items.where((o) => o.symbol == symbol).toList();
        if (list.isEmpty) return EmptyState(title: context.l10n.noOrderHistory, icon: Icons.history_rounded);
        return ListView(children: [for (final o in list) OrderTile(order: o)]);
      },
    );
  }
}
