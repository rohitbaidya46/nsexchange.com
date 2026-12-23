import 'package:clock/clock.dart' as clk;
import 'dart:io';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';

import '../../api/generated/models.g.dart';
import '../../core/format.dart';
import '../../state/providers.dart';
import '../../theme/app_theme.dart';
import '../../theme/tokens.g.dart';
import '../../ui/app_shell.dart';
import '../../ui/common.dart';
import '../p2p/p2p_screens.dart' show p2pStatusLabel, p2pStatusColor;

/// Indian financial years, newest first: "2026-27", "2025-26", …
List<String> financialYears(DateTime now, {int count = 4}) {
  final ist = Fmt.toIst(now);
  final start = ist.month >= 4 ? ist.year : ist.year - 1;
  return [for (var y = start; y > start - count; y--) '$y-${((y + 1) % 100).toString().padLeft(2, '0')}'];
}

String txStatusLabel(BuildContext context, TxStatus s) {
  final l = context.l10n;
  return switch (s) {
    TxStatus.pending => l.statusPending,
    TxStatus.processing => l.statusProcessing,
    TxStatus.completed => l.statusCompleted,
    TxStatus.failed => l.statusFailed,
    TxStatus.refunded => l.statusRefunded,
    TxStatus.cancelled => l.statusCancelled,
  };
}

Color txStatusColor(BuildContext context, TxStatus s) => switch (s) {
      TxStatus.completed => context.ns.up,
      TxStatus.failed || TxStatus.cancelled => context.colors.error,
      TxStatus.refunded => context.ns.mutedForeground,
      _ => context.ns.warning,
    };

typedef _Range = ({String? from, String? to});

enum HistoryTab { trades, deposits, withdrawals, swaps, sells, p2p, tds }

final _historyProvider = FutureProvider.autoDispose.family<List<Widget Function(BuildContext)>, (HistoryTab, _Range)>((ref, a) async {
  final api = ref.watch(apiProvider);
  final (tab, r) = a;
  switch (tab) {
    case HistoryTab.trades:
      final p = await api.getHistoryTrades(from: r.from, to: r.to);
      return [for (final f in p.items) (c) => _TradeRow(f)];
    case HistoryTab.deposits:
      final p = await api.getHistoryDeposits(from: r.from, to: r.to);
      return [
        for (final d in p.items)
          (c) => ListTile(
                leading: AssetIcon(d.asset, size: 28),
                title: Text('${Fmt.asset(d.amount, d.asset)}${d.network == null ? '' : ' · ${d.network}'}'),
                subtitle: Text('${Fmt.dateTime(d.createdAt)}\n${c.l10n.reference}: ${d.reference.length > 20 ? Fmt.shortAddress(d.reference, head: 10, tail: 6) : d.reference}'),
                isThreeLine: true,
                trailing: StatusChip(txStatusLabel(c, d.status), color: txStatusColor(c, d.status)),
              ),
      ];
    case HistoryTab.withdrawals:
      final p = await api.getHistoryWithdrawals(from: r.from, to: r.to);
      return [
        for (final w in p.items)
          (c) => ListTile(
                leading: AssetIcon(w.asset, size: 28),
                title: Text(Fmt.asset(w.amount, w.asset)),
                subtitle: Text('${Fmt.dateTime(w.createdAt)}\n→ ${w.destination.length > 20 ? Fmt.shortAddress(w.destination) : w.destination} · ${c.l10n.fee} ${Fmt.asset(w.fee, w.asset)}'),
                isThreeLine: true,
                trailing: StatusChip(txStatusLabel(c, w.status), color: txStatusColor(c, w.status)),
              ),
      ];
    case HistoryTab.swaps:
      final p = await api.getHistorySwaps(from: r.from, to: r.to);
      return [
        for (final s in p.items)
          (c) => ListTile(
                leading: const Icon(Icons.swap_horiz_rounded),
                title: Text('${Fmt.asset(s.amountFrom, s.from)} → ${Fmt.asset(s.amountTo, s.to)}'),
                subtitle: Text('${Fmt.dateTime(s.createdAt)}${(double.tryParse(s.tdsInr) ?? 0) > 0 ? ' · TDS ${Fmt.inr(s.tdsInr)}' : ''}'),
                trailing: StatusChip(txStatusLabel(c, s.status), color: txStatusColor(c, s.status)),
              ),
      ];
    case HistoryTab.sells:
      final p = await api.getHistorySells(from: r.from, to: r.to);
      return [
        for (final s in p.items)
          (c) => ListTile(
                leading: AssetIcon(s.asset, size: 28),
                title: Text('${Fmt.asset(s.amount, s.asset)} → ${Fmt.inr(s.netInr)}'),
                subtitle: Text('${Fmt.dateTime(s.createdAt)} · TDS ${Fmt.inr(s.tdsInr)}'),
                trailing: StatusChip(txStatusLabel(c, s.status), color: txStatusColor(c, s.status)),
                onTap: () => c.push('/sell/${s.id}'),
              ),
      ];
    case HistoryTab.p2p:
      final p = await api.getP2pOrders(from: r.from, to: r.to);
      return [
        for (final o in p.items)
          (c) => ListTile(
                leading: const Icon(Icons.people_alt_outlined),
                title: Text('${o.side == P2pSide.buy ? c.l10n.buy : c.l10n.sell} ${Fmt.asset(o.qty, 'USDT')} · ${Fmt.inr(o.amountInr)}'),
                subtitle: Text(Fmt.dateTime(o.createdAt)),
                trailing: StatusChip(p2pStatusLabel(c, o.status), color: p2pStatusColor(c, o.status)),
                onTap: () => c.push('/p2p/orders/${o.id}'),
              ),
      ];
    case HistoryTab.tds:
      final p = await api.getHistoryTds(from: r.from, to: r.to);
      final total = p.items.fold<double>(0, (s, t) => s + (double.tryParse(t.tdsInr) ?? 0));
      return [
        if (p.items.isNotEmpty) (c) => Padding(padding: const EdgeInsets.all(NsSpace.s4), child: Notice(c.l10n.tdsTotal(Fmt.inr(total)))),
        for (final t in p.items)
          (c) => ListTile(
                title: Text('${t.symbol} · ${c.l10n.saleValue} ${Fmt.inr(t.saleValueInr)}'),
                subtitle: Text('${Fmt.dateTime(t.ts)} · ${t.reference}'),
                trailing: Text('TDS ${Fmt.inr(t.tdsInr)}', style: c.text.titleSmall),
              ),
      ];
  }
});

class _TradeRow extends StatelessWidget {
  const _TradeRow(this.f);
  final TradeFill f;
  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final quote = f.symbol.split('-').last, base = f.symbol.split('-').first;
    final buy = f.side == Side.buy;
    return ListTile(
      title: Text.rich(TextSpan(children: [
        TextSpan(text: buy ? l.buy : l.sell, style: TextStyle(color: buy ? context.ns.up : context.ns.down, fontWeight: FontWeight.w600)),
        TextSpan(text: '  ${Fmt.asset(f.qty, base)} @ ${Fmt.price(f.price, quote)}'),
      ])),
      subtitle: Text('${Fmt.dateTime(f.ts)}\n${l.fee} ${Fmt.price(f.fee, quote)} · GST ${Fmt.price(f.gst, quote)}${(double.tryParse(f.tds) ?? 0) > 0 ? ' · TDS ${Fmt.price(f.tds, quote)}' : ''}'),
      isThreeLine: true,
      trailing: Text(Fmt.price(f.quoteQty, quote), style: context.text.bodyMedium),
    );
  }
}

class HistoryScreen extends ConsumerStatefulWidget {
  const HistoryScreen({super.key, this.initialTab});
  final String? initialTab;
  @override
  ConsumerState<HistoryScreen> createState() => _HistoryScreenState();
}

class _HistoryScreenState extends ConsumerState<HistoryScreen> {
  DateTimeRange? _range;
  bool _exporting = false;

  _Range get _q => (
        from: _range?.start.toIso8601String().substring(0, 10),
        to: _range?.end.toIso8601String().substring(0, 10),
      );

  Future<void> _export(String kind, ExportFormat format, {String? fy}) async {
    setState(() => _exporting = true);
    final bytes = await guard(context, () => ref.read(apiProvider).getReportsByKind(kind, format: format, fy: fy, from: fy == null ? _q.from : null, to: fy == null ? _q.to : null));
    if (bytes != null) {
      final dir = await getTemporaryDirectory();
      final name = 'ns-exchange-$kind${fy != null ? '-FY$fy' : ''}.${format.value}';
      final file = File('${dir.path}/$name');
      await file.writeAsBytes(bytes, flush: true);
      await SharePlus.instance.share(ShareParams(files: [XFile(file.path, mimeType: format == ExportFormat.csv ? 'text/csv' : 'application/pdf')], title: name));
    }
    if (mounted) setState(() => _exporting = false);
  }

  Future<void> _taxStatement() async {
    final l = context.l10n;
    final years = financialYears(clk.clock.now());
    final fy = await showModalBottomSheet<String>(
      context: context,
      showDragHandle: true,
      isScrollControlled: true,
      builder: (c) => SafeArea(
        child: SingleChildScrollView(child: Column(mainAxisSize: MainAxisSize.min, children: [
          ListTile(title: Text(l.taxStatement, style: c.text.titleMedium), subtitle: Text(l.taxStatementSub)),
          for (final y in years) ListTile(leading: const Icon(Icons.picture_as_pdf_outlined), title: Text('${l.financialYear} $y'), onTap: () => Navigator.pop(c, y)),
        ])),
      ),
    );
    if (fy != null) await _export('tax-statement', ExportFormat.pdf, fy: fy);
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final gate = ref.watch(userProvider) == null ? const GateCard() : null;
    final tabs = {
      HistoryTab.trades: l.tabTrades,
      HistoryTab.deposits: l.tabDeposits,
      HistoryTab.withdrawals: l.tabWithdrawals,
      HistoryTab.swaps: l.tabSwaps,
      HistoryTab.sells: l.tabSells,
      HistoryTab.p2p: l.tabP2p,
      HistoryTab.tds: l.tabTds,
    };
    final initial = HistoryTab.values.indexWhere((t) => t.name == widget.initialTab);
    return DefaultTabController(
      length: tabs.length,
      initialIndex: initial < 0 ? 0 : initial,
      child: Builder(builder: (context) {
        return Scaffold(
          appBar: AppBar(
            title: Text(l.historyTitle),
            actions: [
              IconButton(
                tooltip: _range == null ? l.dateRange : l.clearRange,
                icon: Icon(_range == null ? Icons.date_range_rounded : Icons.event_busy_rounded),
                onPressed: () async {
                  if (_range != null) {
                    setState(() => _range = null);
                    return;
                  }
                  final now = clk.clock.now();
                  final r = await showDateRangePicker(context: context, firstDate: DateTime(2026), lastDate: now, currentDate: now, locale: context.lang == 'hi' ? null : const Locale('en', 'IN'));
                  if (r != null) setState(() => _range = r);
                },
              ),
              PopupMenuButton<String>(
                tooltip: l.export,
                enabled: !_exporting && gate == null,
                icon: _exporting ? const SizedBox.square(dimension: 20, child: CircularProgressIndicator(strokeWidth: 2)) : const Icon(Icons.download_rounded),
                onSelected: (v) {
                  final kind = HistoryTab.values[DefaultTabController.of(context).index].name;
                  switch (v) {
                    case 'csv':
                      _export(kind, ExportFormat.csv);
                    case 'pdf':
                      _export(kind, ExportFormat.pdf);
                    case 'tax':
                      _taxStatement();
                  }
                },
                itemBuilder: (_) => [
                  PopupMenuItem(value: 'csv', child: ListTile(leading: const Icon(Icons.table_chart_outlined), title: Text(l.exportCsv))),
                  PopupMenuItem(value: 'pdf', child: ListTile(leading: const Icon(Icons.picture_as_pdf_outlined), title: Text(l.exportPdf))),
                  PopupMenuItem(value: 'tax', child: ListTile(leading: const Icon(Icons.receipt_long_outlined), title: Text(l.taxStatement))),
                ],
              ),
            ],
            bottom: TabBar(isScrollable: true, tabAlignment: TabAlignment.start, tabs: [for (final t in tabs.values) Tab(text: t)]),
          ),
          body: gate ??
              Column(children: [
                if (_range != null)
                  Padding(
                    padding: const EdgeInsets.all(NsSpace.s2),
                    child: InputChip(
                      label: Text('${Fmt.date(_range!.start)} – ${Fmt.date(_range!.end)}'),
                      onDeleted: () => setState(() => _range = null),
                    ),
                  ),
                Expanded(
                  child: TabBarView(children: [
                    for (final t in tabs.keys)
                      Consumer(builder: (context, ref, _) {
                        final key = (t, _q);
                        return AsyncView(
                          value: ref.watch(_historyProvider(key)),
                          onRetry: () => ref.invalidate(_historyProvider(key)),
                          isEmpty: (x) => x.isEmpty,
                          empty: EmptyState(title: l.noHistory, icon: Icons.history_rounded),
                          data: (rows) => RefreshIndicator(
                            onRefresh: () async => ref.invalidate(_historyProvider(key)),
                            child: ListView.separated(
                              itemCount: rows.length + 1,
                              separatorBuilder: (_, _) => const Divider(height: 1),
                              itemBuilder: (c, i) => i == rows.length
                                  ? Padding(padding: const EdgeInsets.all(NsSpace.s4), child: Text(l.timeIst, style: c.text.bodySmall, textAlign: TextAlign.center))
                                  : rows[i](c),
                            ),
                          ),
                        );
                      }),
                  ]),
                ),
              ]),
        );
      }),
    );
  }
}
