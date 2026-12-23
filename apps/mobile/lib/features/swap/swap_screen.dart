import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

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

const swapAssets = ['INR', 'USDT', 'BTC', 'ETH'];

class SwapScreen extends ConsumerStatefulWidget {
  const SwapScreen({super.key, this.from, this.to});
  final String? from;
  final String? to;
  @override
  ConsumerState<SwapScreen> createState() => _SwapScreenState();
}

class _SwapScreenState extends ConsumerState<SwapScreen> {
  late String _from = swapAssets.contains(widget.from) ? widget.from! : 'INR';
  late String _to = swapAssets.contains(widget.to) && widget.to != _from ? widget.to! : (_from == 'USDT' ? 'INR' : 'USDT');
  final _amount = TextEditingController();
  SwapQuote? _quote;
  String? _error;
  bool _quoting = false;
  bool _accepting = false;
  Timer? _debounce;

  @override
  void dispose() {
    _debounce?.cancel();
    _amount.dispose();
    super.dispose();
  }

  void _changed() {
    setState(() {
      _quote = null;
      _error = null;
    });
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), _getQuote);
  }

  Future<void> _getQuote() async {
    final amt = double.tryParse(_amount.text);
    if (amt == null || amt <= 0) return;
    setState(() => _quoting = true);
    try {
      final q = await ref.read(apiProvider).postSwapQuotes(body: SwapQuoteRequest(from: _from, to: _to, amountFrom: _amount.text.trim()));
      if (mounted) setState(() => _quote = q);
    } on DioException catch (e) {
      if (mounted) setState(() => _error = ApiException.from(e).message);
    } finally {
      if (mounted) setState(() => _quoting = false);
    }
  }

  Future<void> _accept() async {
    final q = _quote;
    if (q == null) return;
    final l = context.l10n;
    setState(() => _accepting = true);
    try {
      final s = await ref.read(apiProvider).postSwapQuotesByIdAccept(q.id);
      if (!mounted) return;
      HapticFeedback.mediumImpact();
      ref.invalidate(balancesProvider);
      await showDialog<void>(
        context: context,
        builder: (c) => AlertDialog(
          icon: Icon(Icons.check_circle_rounded, color: c.ns.up, size: 40),
          title: Text(l.swapDone),
          content: Text('${Fmt.asset(s.amountFrom, s.from)} → ${Fmt.asset(s.amountTo, s.to)}'),
          actions: [TextButton(onPressed: () => Navigator.pop(c), child: Text(l.done))],
        ),
      );
      if (mounted) {
        _amount.clear();
        setState(() => _quote = null);
      }
    } on DioException catch (e) {
      final err = ApiException.from(e);
      if (!mounted) return;
      if (err.isExpiredQuote) {
        _getQuote();
      } else {
        setState(() => _error = err.message);
      }
    } finally {
      if (mounted) setState(() => _accepting = false);
    }
  }

  Widget _assetPicker(String value, ValueChanged<String> onChanged, {required String exclude}) => DropdownButton<String>(
        value: value,
        underline: const SizedBox.shrink(),
        items: [
          for (final a in swapAssets.where((a) => a != exclude))
            DropdownMenuItem(value: a, child: Row(children: [AssetIcon(a, size: 22), const SizedBox(width: 8), Text(a)])),
        ],
        onChanged: (v) {
          if (v != null) onChanged(v);
        },
      );

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final gate = GateCard.check(ref);
    final balances = ref.watch(balancesProvider).value;
    final avail = balanceOf(balances, _from)?.available;
    final q = _quote;
    final ttl = ref.watch(remoteProvider).value?.config.swapQuoteTtlSec.toInt() ?? 12;
    return Scaffold(
      appBar: AppBar(title: Text(l.swapTitle)),
      body: SafeArea(
        child: gate ??
            ListView(padding: const EdgeInsets.all(NsSpace.s4), children: [
              Text(l.swapSub, style: context.text.bodyMedium?.copyWith(color: context.ns.mutedForeground)),
              const SizedBox(height: NsSpace.s4),
              SectionCard(
                child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                  Text(l.youPay, style: context.text.labelMedium),
                  Row(children: [
                    Expanded(
                      child: TextField(
                        controller: _amount,
                        keyboardType: const TextInputType.numberWithOptions(decimal: true),
                        inputFormatters: [FilteringTextInputFormatter.allow(RegExp(r'^\d*\.?\d*'))],
                        style: context.text.headlineSmall,
                        decoration: const InputDecoration(border: InputBorder.none, hintText: '0'),
                        onChanged: (_) => _changed(),
                      ),
                    ),
                    _assetPicker(_from, (v) {
                      _from = v;
                      _changed();
                    }, exclude: _to),
                  ]),
                  Row(children: [
                    Text('${l.available}: ${Fmt.asset(avail, _from)}', style: context.text.bodySmall),
                    const Spacer(),
                    TextButton(onPressed: avail == null ? null : () {
                      _amount.text = avail;
                      _changed();
                    }, child: Text(l.max)),
                  ]),
                ]),
              ),
              Center(
                child: IconButton.filledTonal(
                  tooltip: l.switchAssets,
                  icon: const Icon(Icons.swap_vert_rounded),
                  onPressed: () {
                    final t = _from;
                    _from = _to;
                    _to = t;
                    _changed();
                  },
                ),
              ),
              SectionCard(
                child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                  Text(l.youGet, style: context.text.labelMedium),
                  Row(children: [
                    Expanded(
                      child: _quoting
                          ? const Align(alignment: Alignment.centerLeft, child: SizedBox.square(dimension: 24, child: CircularProgressIndicator(strokeWidth: 2)))
                          : Text(q == null ? '—' : Fmt.asset(q.amountTo, _to, symbol: false), style: context.text.headlineSmall),
                    ),
                    _assetPicker(_to, (v) {
                      _to = v;
                      _changed();
                    }, exclude: _from),
                  ]),
                ]),
              ),
              const SizedBox(height: NsSpace.s3),
              if (_error != null) ...[Notice(_error!, kind: NoticeKind.danger), const SizedBox(height: NsSpace.s3)],
              if (q != null) ...[
                KeyValueRow(l.rate, '1 $_from = ${Fmt.asset(q.rate, _to, decimals: _to == 'INR' ? 2 : 8)}'),
                KeyValueRow(l.spreadIncluded, '${q.spreadPct}%'),
                KeyValueRow(l.gst, Fmt.inr(q.gstInr)),
                if ((double.tryParse(q.tdsInr) ?? 0) > 0) KeyValueRow(l.tds, Fmt.inr(q.tdsInr)),
                const SizedBox(height: NsSpace.s3),
                QuoteCountdown(expiresAt: DateTime.parse(q.expiresAt).toUtc(), ttlSec: ttl, onExpired: _getQuote),
                if ((double.tryParse(q.tdsInr) ?? 0) > 0) ...[const SizedBox(height: NsSpace.s3), Notice(l.tdsNote)],
                const SizedBox(height: NsSpace.s4),
                BusyButton(label: l.confirmSwap, busy: _accepting, onPressed: _accept),
              ] else
                BusyButton(label: l.getQuote, busy: _quoting, onPressed: _getQuote),
              const SizedBox(height: NsSpace.s4),
              const RiskBanner(compact: true),
              TextButton(onPressed: () => context.push('/history?tab=swaps'), child: Text(l.history)),
            ]),
      ),
    );
  }
}
