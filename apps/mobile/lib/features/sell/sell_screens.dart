import 'package:dio/dio.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:share_plus/share_plus.dart';

import '../../api/api_error.dart';
import '../../api/generated/models.g.dart';
import '../../core/format.dart';
import '../../state/market.dart';
import '../../state/providers.dart';
import '../../theme/app_theme.dart';
import '../../theme/tokens.g.dart';
import '../../ui/app_shell.dart';
import '../../ui/common.dart';
import '../../ui/quote_countdown.dart';
import '../auth/reauth.dart';

const sellAssets = ['USDT', 'BTC', 'ETH'];

final bankAccountsProvider = FutureProvider.autoDispose<List<BankAccount>>((ref) => ref.watch(apiProvider).getAccountBankAccounts());

class SellScreen extends ConsumerStatefulWidget {
  const SellScreen({super.key, this.asset});
  final String? asset;
  @override
  ConsumerState<SellScreen> createState() => _SellScreenState();
}

class _SellScreenState extends ConsumerState<SellScreen> {
  late String _asset = sellAssets.contains(widget.asset) ? widget.asset! : 'USDT';
  final _amount = TextEditingController();
  SellQuote? _quote;
  String? _error;
  bool _quoting = false, _selling = false;

  @override
  void dispose() {
    _amount.dispose();
    super.dispose();
  }

  Future<void> _getQuote() async {
    if (!((double.tryParse(_amount.text) ?? 0) > 0)) {
      setState(() => _error = context.l10n.errAmount);
      return;
    }
    setState(() {
      _quoting = true;
      _error = null;
    });
    try {
      final q = await ref.read(apiProvider).postSellQuotes(body: SellQuoteRequest(asset: _asset, amount: _amount.text.trim()));
      if (mounted) setState(() => _quote = q);
    } on DioException catch (e) {
      if (mounted) setState(() => _error = ApiException.from(e).message);
    } finally {
      if (mounted) setState(() => _quoting = false);
    }
  }

  Future<void> _sell(BankAccount bank) async {
    final q = _quote;
    if (q == null) return;
    final token = await reauthenticate(context, purpose: 'sell');
    if (token == null || !mounted) return;
    setState(() => _selling = true);
    try {
      final order = await ref.read(apiProvider).postSellQuotesByIdAccept(q.id, body: SellAcceptRequest(bankAccountId: bank.id), reauthToken: token);
      if (!mounted) return;
      HapticFeedback.mediumImpact();
      ref.invalidate(balancesProvider);
      context.pushReplacement('/sell/${order.id}');
    } on DioException catch (e) {
      final err = ApiException.from(e);
      if (!mounted) return;
      setState(() {
        _error = err.message;
        if (err.isExpiredQuote) _quote = null;
      });
    } finally {
      if (mounted) setState(() => _selling = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final gate = GateCard.check(ref);
    final avail = balanceOf(ref.watch(balancesProvider).value, _asset)?.available;
    final q = _quote;
    return Scaffold(
      appBar: AppBar(title: Text(l.sellTitle)),
      body: SafeArea(
        child: gate ??
            AsyncView(
              value: ref.watch(bankAccountsProvider),
              onRetry: () => ref.invalidate(bankAccountsProvider),
              data: (banks) {
                final bank = banks.where((b) => b.verified).firstOrNull;
                return ListView(padding: const EdgeInsets.all(NsSpace.s4), children: [
                  Text(l.sellSub, style: context.text.bodyMedium?.copyWith(color: context.ns.mutedForeground)),
                  const SizedBox(height: NsSpace.s4),
                  if (bank == null)
                    Notice(l.noVerifiedBank, kind: NoticeKind.warning, action: TextButton(onPressed: () => context.push('/kyc'), child: Text(l.viewKyc)))
                  else ...[
                    SegmentedButton<String>(
                      segments: [for (final a in sellAssets) ButtonSegment(value: a, label: Text(a), icon: AssetIcon(a, size: 18))],
                      selected: {_asset},
                      onSelectionChanged: (s) => setState(() {
                        _asset = s.first;
                        _quote = null;
                        _amount.clear();
                      }),
                    ),
                    const SizedBox(height: NsSpace.s3),
                    TextField(
                      controller: _amount,
                      keyboardType: const TextInputType.numberWithOptions(decimal: true),
                      inputFormatters: [FilteringTextInputFormatter.allow(RegExp(r'^\d*\.?\d*'))],
                      onChanged: (_) => setState(() => _quote = null),
                      decoration: InputDecoration(
                        labelText: l.amount,
                        suffixText: _asset,
                        helperText: '${l.available}: ${Fmt.asset(avail, _asset)}',
                        errorText: _error,
                        errorMaxLines: 3,
                        suffixIcon: TextButton(onPressed: () => setState(() {
                          _amount.text = avail ?? '';
                          _quote = null;
                        }), child: Text(l.max)),
                      ),
                    ),
                    const SizedBox(height: NsSpace.s3),
                    SectionCard(
                      title: l.payoutTo,
                      child: ListTile(
                        contentPadding: EdgeInsets.zero,
                        leading: const Icon(Icons.account_balance_outlined),
                        title: Text('${bank.bankName} ${Fmt.account(bank.accountLast4)}'),
                        subtitle: Text(bank.holderName),
                        trailing: Icon(Icons.verified_rounded, color: context.ns.up),
                      ),
                    ),
                    const SizedBox(height: NsSpace.s3),
                    if (q != null) ...[
                      KeyValueRow(l.rate, '1 ${q.asset} = ${Fmt.inr(q.rate)}'),
                      KeyValueRow(l.grossValue, Fmt.inr(q.grossInr)),
                      KeyValueRow(l.tds, '− ${Fmt.inr(q.tdsInr)}'),
                      KeyValueRow(l.platformFee, '− ${Fmt.inr(q.feeInr)}'),
                      KeyValueRow(l.gstOnFee, '− ${Fmt.inr(q.gstInr)}'),
                      const Divider(),
                      KeyValueRow(l.netPayout, Fmt.inr(q.netInr), emphasis: true, valueColor: context.ns.up),
                      const SizedBox(height: NsSpace.s2),
                      QuoteCountdown(expiresAt: DateTime.parse(q.expiresAt).toUtc(), ttlSec: 12, onExpired: _getQuote),
                      const SizedBox(height: NsSpace.s3),
                      Notice(l.tdsNote),
                      const SizedBox(height: NsSpace.s4),
                      BusyButton(label: l.sellNow, busy: _selling, onPressed: () => _sell(bank)),
                    ] else
                      BusyButton(label: l.getQuote, busy: _quoting, onPressed: _getQuote),
                  ],
                  const SizedBox(height: NsSpace.s4),
                  const RiskBanner(compact: true),
                ]);
              },
            ),
      ),
    );
  }
}

final sellOrderProvider = FutureProvider.autoDispose.family<SellOrder, String>((ref, id) => ref.watch(apiProvider).getSellOrdersById(id));

class SellReceiptScreen extends ConsumerWidget {
  const SellReceiptScreen({super.key, required this.id});
  final String id;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    return Scaffold(
      appBar: AppBar(title: Text(l.sellReceiptTitle)),
      body: AsyncView(
        value: ref.watch(sellOrderProvider(id)),
        onRetry: () => ref.invalidate(sellOrderProvider(id)),
        data: (o) {
          final lines = [
            (l.orderId, o.id),
            (l.date, Fmt.dateTime(o.createdAt)),
            (l.amount, Fmt.asset(o.amount, o.asset)),
            (l.rate, Fmt.inr(o.rate)),
            (l.grossValue, Fmt.inr(o.grossInr)),
            (l.tds, Fmt.inr(o.tdsInr)),
            (l.platformFee, Fmt.inr(o.feeInr)),
            (l.gstOnFee, Fmt.inr(o.gstInr)),
            (l.netPayout, Fmt.inr(o.netInr)),
            (l.payoutTo, '${o.bankAccount.bankName} ${Fmt.account(o.bankAccount.accountLast4)}'),
            if (o.utr != null) (l.utrShort, o.utr!),
          ];
          return ListView(padding: const EdgeInsets.all(NsSpace.s4), children: [
            Icon(Icons.check_circle_rounded, color: context.ns.up, size: 56),
            const SizedBox(height: NsSpace.s2),
            Text(l.sellPaid, style: context.text.titleLarge, textAlign: TextAlign.center),
            Text(Fmt.inr(o.netInr), style: context.text.headlineMedium?.copyWith(fontWeight: FontWeight.w700), textAlign: TextAlign.center),
            const SizedBox(height: NsSpace.s4),
            SectionCard(child: Column(children: [for (final (k, v) in lines) KeyValueRow(k, v, copyable: k == l.utrShort || k == l.orderId)])),
            const SizedBox(height: NsSpace.s3),
            Text(l.timeIst, style: context.text.bodySmall, textAlign: TextAlign.center),
            const SizedBox(height: NsSpace.s3),
            OutlinedButton.icon(
              icon: const Icon(Icons.ios_share_rounded),
              label: Text(l.downloadReceipt),
              onPressed: () => SharePlus.instance.share(ShareParams(text: ['NS Exchange · ${l.sellReceiptTitle}', for (final (k, v) in lines) '$k: $v'].join('\n'))),
            ),
            const SizedBox(height: NsSpace.s2),
            FilledButton(onPressed: () => context.go('/wallet'), child: Text(l.done)),
          ]);
        },
      ),
    );
  }
}
