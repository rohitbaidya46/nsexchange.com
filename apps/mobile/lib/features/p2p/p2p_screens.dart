import 'package:clock/clock.dart' as clk;
import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter/services.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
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
import '../auth/reauth.dart';
import '../sell/sell_screens.dart' show bankAccountsProvider;

typedef OfferQuery = ({P2pSide side, P2pPaymentMethod? method, String? amount});

final p2pOffersProvider = FutureProvider.autoDispose.family<List<P2pOffer>, OfferQuery>(
    (ref, q) => ref.watch(apiProvider).getP2pOffers(side: q.side, method: q.method, amountInr: q.amount));
final p2pOfferProvider = FutureProvider.autoDispose.family<P2pOffer, String>((ref, id) => ref.watch(apiProvider).getP2pOffersById(id));
final p2pLimitsProvider = FutureProvider.autoDispose<P2pLimits>((ref) {
  ref.watch(userProvider);
  return ref.watch(apiProvider).getP2pLimits();
});
final p2pOrdersProvider = FutureProvider.autoDispose<PageP2pOrder>((ref) => ref.watch(apiProvider).getP2pOrders());
final upiIdsProvider = FutureProvider.autoDispose<List<UpiId>>((ref) => ref.watch(apiProvider).getAccountUpiIds());

String methodLabel(P2pPaymentMethod m) => switch (m) {
      P2pPaymentMethod.upi => 'UPI',
      P2pPaymentMethod.imps => 'IMPS',
      P2pPaymentMethod.neft => 'NEFT',
    };

String p2pStatusLabel(BuildContext context, P2pOrderStatus s) {
  final l = context.l10n;
  return switch (s) {
    P2pOrderStatus.pendingPayment => l.p2pPending,
    P2pOrderStatus.paid => l.p2pPaid,
    P2pOrderStatus.released => l.p2pReleased,
    P2pOrderStatus.disputed => l.p2pDisputed,
    P2pOrderStatus.cancelled => l.p2pCancelled,
    P2pOrderStatus.expired => l.p2pExpired,
  };
}

Color p2pStatusColor(BuildContext context, P2pOrderStatus s) => switch (s) {
      P2pOrderStatus.released => context.ns.up,
      P2pOrderStatus.disputed => context.colors.error,
      P2pOrderStatus.pendingPayment || P2pOrderStatus.paid => context.ns.warning,
      _ => context.ns.mutedForeground,
    };

// ------------------------------------------------------------------ marketplace

class P2pScreen extends ConsumerStatefulWidget {
  const P2pScreen({super.key, this.initialSide});
  final String? initialSide;
  @override
  ConsumerState<P2pScreen> createState() => _P2pScreenState();
}

class _P2pScreenState extends ConsumerState<P2pScreen> {
  late P2pSide _side = widget.initialSide == 'sell' ? P2pSide.sell : P2pSide.buy;
  P2pPaymentMethod? _method;
  final _amount = TextEditingController();
  String? _amountQuery;
  Timer? _debounce;

  @override
  void dispose() {
    _debounce?.cancel();
    _amount.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final user = ref.watch(userProvider);
    final query = (side: _side, method: _method, amount: _amountQuery);
    return Scaffold(
      appBar: AppBar(
        title: Text(l.p2pTitle),
        actions: [
          if (user != null) TextButton(onPressed: () => context.push('/p2p/orders'), child: Text(l.myOrders)),
          const ShellActions(),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () async {
          ref.invalidate(p2pOffersProvider(query));
          ref.invalidate(p2pLimitsProvider);
        },
        child: ListView(padding: const EdgeInsets.all(NsSpace.s4), children: [
          Text(l.p2pSub, style: context.text.bodySmall?.copyWith(color: context.ns.mutedForeground)),
          const SizedBox(height: NsSpace.s3),
          SegmentedButton<P2pSide>(
            segments: [ButtonSegment(value: P2pSide.buy, label: Text(l.buyUsdt)), ButtonSegment(value: P2pSide.sell, label: Text(l.sellUsdt))],
            selected: {_side},
            onSelectionChanged: (s) => setState(() => _side = s.first),
          ),
          const SizedBox(height: NsSpace.s3),
          Row(children: [
            Expanded(
              child: TextField(
                controller: _amount,
                keyboardType: TextInputType.number,
                inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                decoration: InputDecoration(labelText: l.amountInr, prefixText: '₹ ', isDense: true),
                onChanged: (v) {
                  _debounce?.cancel();
                  _debounce = Timer(const Duration(milliseconds: 400), () => setState(() => _amountQuery = v.isEmpty ? null : v));
                },
              ),
            ),
            const SizedBox(width: NsSpace.s2),
            DropdownButton<P2pPaymentMethod?>(
              value: _method,
              items: [
                DropdownMenuItem(value: null, child: Text(l.allMethods)),
                for (final m in P2pPaymentMethod.values) DropdownMenuItem(value: m, child: Text(methodLabel(m))),
              ],
              onChanged: (m) => setState(() => _method = m),
            ),
          ]),
          if (user != null) ...[const SizedBox(height: NsSpace.s3), const _LimitsLine()],
          const SizedBox(height: NsSpace.s3),
          AsyncView(
            value: ref.watch(p2pOffersProvider(query)),
            onRetry: () => ref.invalidate(p2pOffersProvider(query)),
            isEmpty: (x) => x.isEmpty,
            empty: EmptyState(title: l.noOffers, icon: Icons.storefront_outlined),
            data: (offers) => Column(children: [for (final o in offers) OfferCard(offer: o)]),
          ),
          const SizedBox(height: NsSpace.s3),
          const RiskBanner(compact: true),
          TextButton(onPressed: () => context.push('/legal/p2p-terms'), child: Text(l.learnMore)),
        ]),
      ),
    );
  }
}

class _LimitsLine extends ConsumerWidget {
  const _LimitsLine();
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final limits = ref.watch(p2pLimitsProvider).value;
    if (limits == null) return const SizedBox.shrink();
    final used = double.tryParse(limits.usedTodayInr) ?? 0, max = double.tryParse(limits.dailyLimitInr) ?? 1;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Text(context.l10n.limitsToday(Fmt.inr(used, decimals: 0), Fmt.inr(max, decimals: 0), Fmt.inr(limits.perOrderMaxInr, decimals: 0)), style: context.text.bodySmall),
      const SizedBox(height: 4),
      LinearProgressIndicator(value: (used / max).clamp(0, 1).toDouble()),
    ]);
  }
}

class MerchantLine extends StatelessWidget {
  const MerchantLine({super.key, required this.merchant});
  final P2pMerchant merchant;
  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final m = merchant;
    return Row(children: [
      CircleAvatar(radius: 16, child: Text(m.name.substring(0, 1))),
      const SizedBox(width: NsSpace.s2),
      Expanded(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            Flexible(child: Text(m.name, style: context.text.titleSmall, overflow: TextOverflow.ellipsis)),
            if (m.verified) Padding(padding: const EdgeInsets.only(left: 4), child: Icon(Icons.verified_rounded, size: 16, color: context.colors.primary, semanticLabel: l.merchantVerified)),
            const SizedBox(width: 6),
            Icon(Icons.circle, size: 8, color: m.online ? context.ns.up : context.ns.mutedForeground),
            const SizedBox(width: 2),
            Text(m.online ? l.online : l.offline, style: context.text.labelSmall),
          ]),
          Text('${l.tradesCompletion('${m.tradeCount30d}', m.completionRate)} · ${l.avgRelease('${m.avgReleaseMin}')}', style: context.text.bodySmall?.copyWith(color: context.ns.mutedForeground)),
        ]),
      ),
    ]);
  }
}

class OfferCard extends StatelessWidget {
  const OfferCard({super.key, required this.offer});
  final P2pOffer offer;
  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final o = offer;
    final buy = o.side == P2pSide.buy;
    return Card(
      child: InkWell(
        onTap: () => context.push('/p2p/offers/${o.id}'),
        child: Padding(
          padding: const EdgeInsets.all(NsSpace.s3),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            MerchantLine(merchant: o.merchant),
            const SizedBox(height: NsSpace.s2),
            Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
              Text(Fmt.inr(o.price), style: context.text.titleLarge?.copyWith(fontWeight: FontWeight.w700)),
              Text(' /USDT', style: context.text.bodySmall),
              const Spacer(),
              FilledButton(
                style: FilledButton.styleFrom(backgroundColor: buy ? context.ns.up : context.ns.down, foregroundColor: Colors.white),
                onPressed: o.merchant.online ? () => context.push('/p2p/offers/${o.id}') : null,
                child: Text(buy ? l.buy : l.sell),
              ),
            ]),
            const SizedBox(height: NsSpace.s1),
            Text('${l.limits}: ${Fmt.inr(o.minInr, decimals: 0)} – ${Fmt.inr(o.maxInr, decimals: 0)} · ${l.availableQty}: ${Fmt.asset(o.availableQty, 'USDT')}', style: context.text.bodySmall),
            const SizedBox(height: NsSpace.s1),
            Wrap(spacing: 6, children: [
              for (final m in o.paymentMethods) StatusChip(methodLabel(m), color: context.colors.primary),
              StatusChip(l.paymentWindow('${o.paymentWindowMin}')),
            ]),
          ]),
        ),
      ),
    );
  }
}

// ------------------------------------------------------------------ offer → order

class P2pOfferScreen extends ConsumerStatefulWidget {
  const P2pOfferScreen({super.key, required this.id});
  final String id;
  @override
  ConsumerState<P2pOfferScreen> createState() => _P2pOfferScreenState();
}

class _P2pOfferScreenState extends ConsumerState<P2pOfferScreen> {
  final _amount = TextEditingController();
  String? _methodId;
  String? _error;
  bool _busy = false;

  @override
  void dispose() {
    _amount.dispose();
    super.dispose();
  }

  Future<void> _create(P2pOffer offer) async {
    final l = context.l10n;
    final amt = double.tryParse(_amount.text) ?? 0;
    if (amt < (double.tryParse(offer.minInr) ?? 0) || amt > (double.tryParse(offer.maxInr) ?? 0)) {
      setState(() => _error = '${l.limits}: ${Fmt.inr(offer.minInr, decimals: 0)} – ${Fmt.inr(offer.maxInr, decimals: 0)}');
      return;
    }
    if (_methodId == null) {
      setState(() => _error = l.noPaymentMethods);
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final o = await ref.read(apiProvider).postP2pOrders(body: CreateP2pOrderRequest(offerId: offer.id, amountInr: amt.toStringAsFixed(2), paymentMethodId: _methodId!));
      ref.invalidate(p2pLimitsProvider);
      ref.invalidate(balancesProvider);
      if (mounted) context.pushReplacement('/p2p/orders/${o.id}');
    } on DioException catch (e) {
      final err = ApiException.from(e);
      setState(() => _error = err.fieldErrors.values.firstOrNull ?? err.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final gate = GateCard.check(ref);
    return Scaffold(
      appBar: AppBar(title: Text(l.p2pTitle)),
      body: SafeArea(
        child: AsyncView(
          value: ref.watch(p2pOfferProvider(widget.id)),
          onRetry: () => ref.invalidate(p2pOfferProvider(widget.id)),
          data: (o) {
            final buy = o.side == P2pSide.buy;
            final amt = double.tryParse(_amount.text) ?? 0;
            final qty = amt / (double.tryParse(o.price) ?? 1);
            final fee = qty * (double.tryParse(o.feePct) ?? 0) / 100;
            return ListView(padding: const EdgeInsets.all(NsSpace.s4), children: [
              Text(l.offerTitle(buy ? l.buy : l.sell, o.merchant.name), style: context.text.titleLarge),
              const SizedBox(height: NsSpace.s3),
              SectionCard(
                child: Column(children: [
                  MerchantLine(merchant: o.merchant),
                  const Divider(height: NsSpace.s6),
                  KeyValueRow(l.price, '${Fmt.inr(o.price)} /USDT', emphasis: true),
                  KeyValueRow(l.limits, '${Fmt.inr(o.minInr, decimals: 0)} – ${Fmt.inr(o.maxInr, decimals: 0)}'),
                  KeyValueRow(l.availableQty, Fmt.asset(o.availableQty, 'USDT')),
                  KeyValueRow(l.method, o.paymentMethods.map(methodLabel).join(' · ')),
                  KeyValueRow(l.paymentWindow('${o.paymentWindowMin}'), ''),
                ]),
              ),
              if (o.terms != null) ...[const SizedBox(height: NsSpace.s3), SectionCard(title: l.merchantTerms, child: Text(o.terms!))],
              const SizedBox(height: NsSpace.s3),
              if (gate != null)
                gate
              else ...[
                TextField(
                  controller: _amount,
                  keyboardType: TextInputType.number,
                  inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                  onChanged: (_) => setState(() {}),
                  decoration: InputDecoration(labelText: l.amountInr, prefixText: '₹ ', errorText: _error, errorMaxLines: 3),
                ),
                const SizedBox(height: NsSpace.s3),
                _MethodPicker(offer: o, selected: _methodId, onChanged: (id) => setState(() => _methodId = id)),
                if (amt > 0) ...[
                  const SizedBox(height: NsSpace.s3),
                  KeyValueRow(buy ? l.youReceiveUsdt : l.youSendUsdt, Fmt.asset(buy ? qty - fee : qty, 'USDT'), emphasis: true),
                  KeyValueRow(l.p2pFee(o.feePct), Fmt.asset(fee, 'USDT')),
                  if (!buy) KeyValueRow(l.tdsEstimated, Fmt.inr(amt * 0.01)),
                ],
                const SizedBox(height: NsSpace.s3),
                Notice(l.ownAccountRule, kind: NoticeKind.warning),
                const SizedBox(height: NsSpace.s2),
                Notice(l.noCryptoRemarks),
                const SizedBox(height: NsSpace.s4),
                BusyButton(label: l.createOrder, busy: _busy, onPressed: o.merchant.online ? () => _create(o) : null),
              ],
            ]);
          },
        ),
      ),
    );
  }
}

class _MethodPicker extends ConsumerWidget {
  const _MethodPicker({required this.offer, required this.selected, required this.onChanged});
  final P2pOffer offer;
  final String? selected;
  final ValueChanged<String?> onChanged;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final upis = ref.watch(upiIdsProvider).value ?? const [];
    final banks = ref.watch(bankAccountsProvider).value ?? const [];
    final options = <(String, String, IconData)>[
      if (offer.paymentMethods.contains(P2pPaymentMethod.upi))
        for (final u in upis.where((u) => u.verified)) (u.id, 'UPI · ${u.vpaMasked}', Icons.qr_code_rounded),
      if (offer.paymentMethods.any((m) => m != P2pPaymentMethod.upi))
        for (final b in banks.where((b) => b.verified)) (b.id, '${b.bankName} ${Fmt.account(b.accountLast4)}', Icons.account_balance_outlined),
    ];
    if (options.isEmpty) {
      return Notice(l.noPaymentMethods, kind: NoticeKind.warning, action: TextButton(onPressed: () => context.push('/account/payments'), child: Text(l.addUpi)));
    }
    if (selected == null || !options.any((o) => o.$1 == selected)) {
      WidgetsBinding.instance.addPostFrameCallback((_) => onChanged(options.first.$1));
    }
    return RadioGroup<String>(
      groupValue: selected,
      onChanged: onChanged,
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(offer.side == P2pSide.buy ? l.payFrom : l.receiveTo, style: context.text.titleSmall),
        for (final (id, label, icon) in options)
          RadioListTile<String>(value: id, contentPadding: EdgeInsets.zero, title: Text(label), secondary: Icon(icon)),
      ]),
    );
  }
}

// ------------------------------------------------------------------ my orders

class P2pOrdersScreen extends ConsumerWidget {
  const P2pOrdersScreen({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    return Scaffold(
      appBar: AppBar(title: Text(l.myOrders)),
      body: AsyncView(
        value: ref.watch(p2pOrdersProvider),
        onRetry: () => ref.invalidate(p2pOrdersProvider),
        isEmpty: (p) => p.items.isEmpty,
        empty: EmptyState(title: l.noP2pOrders, icon: Icons.people_alt_outlined),
        data: (page) => RefreshIndicator(
          onRefresh: () async => ref.invalidate(p2pOrdersProvider),
          child: ListView.separated(
            itemCount: page.items.length,
            separatorBuilder: (_, _) => const Divider(height: 1),
            itemBuilder: (_, i) {
              final o = page.items[i];
              return ListTile(
                title: Text('${o.side == P2pSide.buy ? l.buy : l.sell} ${Fmt.asset(o.qty, 'USDT')} · ${Fmt.inr(o.amountInr)}'),
                subtitle: Text('${o.offer.merchant.name} · ${Fmt.dateTime(o.createdAt)}'),
                trailing: StatusChip(p2pStatusLabel(context, o.status), color: p2pStatusColor(context, o.status)),
                onTap: () => context.push('/p2p/orders/${o.id}'),
              );
            },
          ),
        ),
      ),
    );
  }
}

// ------------------------------------------------------------------ order room

class P2pOrderScreen extends ConsumerStatefulWidget {
  const P2pOrderScreen({super.key, required this.id});
  final String id;
  @override
  ConsumerState<P2pOrderScreen> createState() => _P2pOrderScreenState();
}

class _P2pOrderScreenState extends ConsumerState<P2pOrderScreen> {
  P2pOrder? _order;
  List<P2pMessage> _messages = const [];
  Object? _error;
  Timer? _poll;
  Timer? _tick;
  void Function()? _unsub;
  final _msg = TextEditingController();
  bool _busy = false;

  static const _final = {P2pOrderStatus.released, P2pOrderStatus.cancelled, P2pOrderStatus.expired};

  @override
  void initState() {
    super.initState();
    _load();
    // The "p2p:{id}" channel pushes changes; polling is the fallback while the order is live.
    _unsub = ref.read(marketSocketProvider).subscribe('p2p:${widget.id}', (_) => _load());
    _poll = Timer.periodic(const Duration(seconds: 3), (_) {
      if (_order == null || !_final.contains(_order!.status)) _load();
    });
    _tick = Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted) setState(() {});
    });
  }

  @override
  void dispose() {
    _poll?.cancel();
    _tick?.cancel();
    _unsub?.call();
    _msg.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final api = ref.read(apiProvider);
      final r = await Future.wait([api.getP2pOrdersById(widget.id), api.getP2pOrdersByIdMessages(widget.id)]);
      if (!mounted) return;
      final prev = _order?.status;
      setState(() {
        _order = r[0] as P2pOrder;
        _messages = r[1] as List<P2pMessage>;
        _error = null;
      });
      if (prev != null && prev != _order!.status) {
        HapticFeedback.selectionClick();
        SemanticsService.sendAnnouncement(View.of(context), p2pStatusLabel(context, _order!.status), Directionality.of(context));
        ref.invalidate(balancesProvider);
      }
    } catch (e) {
      if (mounted && _order == null) setState(() => _error = e);
    }
  }

  Future<void> _act(Future<P2pOrder> Function() f) async {
    setState(() => _busy = true);
    final o = await guard(context, f);
    if (!mounted) return;
    setState(() => _busy = false);
    if (o != null) {
      setState(() => _order = o);
      _load();
    }
  }

  Future<bool> _ask(String title, String body, {String? check, bool danger = false}) async {
    final l = context.l10n;
    var checked = check == null;
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => StatefulBuilder(
        builder: (c, set) => AlertDialog(
          title: Text(title),
          content: Column(mainAxisSize: MainAxisSize.min, children: [
            Text(body),
            if (check != null)
              CheckboxListTile(
                contentPadding: EdgeInsets.zero,
                value: checked,
                onChanged: (v) => set(() => checked = v ?? false),
                title: Text(check, style: c.text.bodySmall),
                controlAffinity: ListTileControlAffinity.leading,
              ),
          ]),
          actions: [
            TextButton(onPressed: () => Navigator.pop(c, false), child: Text(l.cancel)),
            FilledButton(
              style: danger ? FilledButton.styleFrom(backgroundColor: c.colors.error) : null,
              onPressed: checked ? () => Navigator.pop(c, true) : null,
              child: Text(l.confirm),
            ),
          ],
        ),
      ),
    );
    return ok ?? false;
  }

  Future<void> _uploadProof({required bool evidence}) async {
    final img = await ImagePicker().pickImage(source: ImageSource.gallery, maxWidth: 2000, imageQuality: 85);
    if (img == null || !mounted) return;
    final bytes = await img.readAsBytes();
    final api = ref.read(apiProvider);
    await _act(() => evidence
        ? api.postP2pOrdersByIdDisputeEvidence(widget.id, file: MultipartFile.fromBytes(bytes, filename: img.name))
        : api.postP2pOrdersByIdProof(widget.id, file: MultipartFile.fromBytes(bytes, filename: img.name)));
  }

  Future<void> _dispute() async {
    final l = context.l10n;
    final r = await showModalBottomSheet<(OpenDisputeRequestReason, String)>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (_) => _DisputeSheet(isBuyer: _order!.side == P2pSide.buy),
    );
    if (r == null || !mounted) return;
    await _act(() => ref.read(apiProvider).postP2pOrdersByIdDispute(widget.id, body: OpenDisputeRequest(reason: r.$1, description: r.$2)));
    if (mounted) toast(context, l.disputeOpen);
  }

  Future<void> _send() async {
    final text = _msg.text.trim();
    if (text.isEmpty) return;
    _msg.clear();
    await guard(context, () => ref.read(apiProvider).postP2pOrdersByIdMessages(widget.id, body: SendP2pMessageRequest(text: text)));
    _load();
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final o = _order;
    return Scaffold(
      appBar: AppBar(title: Text(l.orderTitle)),
      body: SafeArea(
        child: o == null
            ? (_error != null ? ErrorState(error: _error!, onRetry: _load) : const LoadingState())
            : Column(children: [
                Expanded(
                  child: ListView(padding: const EdgeInsets.all(NsSpace.s4), children: [
                    _statusHeader(o),
                    const SizedBox(height: NsSpace.s3),
                    _summary(o),
                    const SizedBox(height: NsSpace.s3),
                    if (o.payee != null && !_final.contains(o.status)) ...[_payee(o), const SizedBox(height: NsSpace.s3)],
                    ..._actions(o),
                    const SizedBox(height: NsSpace.s4),
                    Semantics(header: true, child: Text(l.chat, style: context.text.titleMedium)),
                    const SizedBox(height: NsSpace.s2),
                    Notice(l.chatSafety, kind: NoticeKind.warning),
                    const SizedBox(height: NsSpace.s2),
                    for (final m in _messages) _Bubble(message: m),
                  ]),
                ),
                if (!_final.contains(o.status))
                  Padding(
                    padding: const EdgeInsets.fromLTRB(NsSpace.s3, NsSpace.s1, NsSpace.s1, NsSpace.s2),
                    child: Row(children: [
                      Expanded(
                        child: TextField(
                          controller: _msg,
                          maxLength: 1000,
                          textInputAction: TextInputAction.send,
                          onSubmitted: (_) => _send(),
                          decoration: InputDecoration(hintText: l.typeMessage, counterText: '', isDense: true),
                        ),
                      ),
                      IconButton(tooltip: l.send, icon: const Icon(Icons.send_rounded), onPressed: _send),
                    ]),
                  ),
              ]),
      ),
    );
  }

  Widget _statusHeader(P2pOrder o) {
    final l = context.l10n;
    final left = DateTime.parse(o.payByAt).toUtc().difference(clk.clock.now().toUtc());
    final timer = left.isNegative ? '00:00' : Fmt.mmss(left);
    return Container(
      padding: const EdgeInsets.all(NsSpace.s3),
      decoration: BoxDecoration(color: p2pStatusColor(context, o.status).withValues(alpha: 0.12), borderRadius: BorderRadius.circular(NsRadius.md)),
      child: Row(children: [
        Expanded(
          child: Semantics(
            liveRegion: true,
            child: Text(p2pStatusLabel(context, o.status), style: context.text.titleMedium?.copyWith(color: p2pStatusColor(context, o.status), fontWeight: FontWeight.w700)),
          ),
        ),
        if (o.status == P2pOrderStatus.pendingPayment)
          Text(o.side == P2pSide.buy ? l.payWithin(timer) : l.buyerPaysWithin(timer), style: context.text.titleSmall?.copyWith(fontFeatures: const [FontFeature.tabularFigures()])),
      ]),
    );
  }

  Widget _summary(P2pOrder o) {
    final l = context.l10n;
    final buy = o.side == P2pSide.buy;
    return SectionCard(
      child: Column(children: [
        MerchantLine(merchant: o.offer.merchant),
        const Divider(height: NsSpace.s6),
        KeyValueRow(l.amount, Fmt.inr(o.amountInr), emphasis: true),
        KeyValueRow(l.price, '${Fmt.inr(o.offer.price)} /USDT'),
        KeyValueRow(buy ? l.youReceiveUsdt : l.youSendUsdt, Fmt.asset(buy ? o.netQty : o.qty, 'USDT')),
        KeyValueRow(l.p2pFee(o.offer.feePct), Fmt.asset(o.feeQty, 'USDT')),
        if (!buy) KeyValueRow(l.tdsEstimated, Fmt.inr(o.tdsInr)),
        KeyValueRow(buy ? l.payFrom : l.receiveTo, o.myPaymentMethod.label),
        KeyValueRow(l.orderId, o.id, copyable: true),
        KeyValueRow(l.date, Fmt.dateTime(o.createdAt)),
        if (o.dispute != null) ...[
          const Divider(),
          KeyValueRow(
            l.disputeStatusLabel(switch (o.dispute!.status) {
              P2pDisputeStatus.open => l.statusOpen,
              P2pDisputeStatus.underReview => l.statusUnderReview,
              _ => l.statusResolved,
            }),
            l.evidenceCount('${o.dispute!.evidenceCount}'),
          ),
        ],
      ]),
    );
  }

  Widget _payee(P2pOrder o) {
    final l = context.l10n;
    final p = o.payee!;
    final buy = o.side == P2pSide.buy;
    return SectionCard(
      title: buy ? l.payTo : l.receiveTo,
      child: Column(children: [
        KeyValueRow(l.name, p.name, copyable: buy),
        KeyValueRow(l.method, methodLabel(p.method)),
        if (p.vpa != null) KeyValueRow(l.upiId, p.vpa!, copyable: buy),
        if (p.accountLast4 != null) KeyValueRow(l.accountNumber, Fmt.account(p.accountLast4!)),
        if (p.ifsc != null) KeyValueRow(l.ifsc, p.ifsc!, copyable: buy),
        if (buy) KeyValueRow(l.amount, Fmt.inr(o.amountInr), copyable: false, emphasis: true),
        if (buy) ...[const SizedBox(height: NsSpace.s2), Notice(l.noCryptoRemarks)],
      ]),
    );
  }

  List<Widget> _actions(P2pOrder o) {
    final l = context.l10n;
    final buy = o.side == P2pSide.buy;
    final api = ref.read(apiProvider);
    final out = <Widget>[];
    if (buy && o.status == P2pOrderStatus.pendingPayment) {
      out.addAll([
        BusyButton(
          label: l.iHavePaid,
          busy: _busy,
          onPressed: () async {
            if (await _ask(l.confirmPaidTitle, l.confirmPaidBody)) await _act(() => api.postP2pOrdersByIdPaid(o.id));
          },
        ),
        const SizedBox(height: NsSpace.s2),
        OutlinedButton.icon(onPressed: _busy ? null : () => _uploadProof(evidence: false), icon: Icon(o.proofUploaded ? Icons.check_rounded : Icons.upload_file_rounded), label: Text(l.uploadProof)),
        TextButton(
          onPressed: _busy
              ? null
              : () async {
                  if (await _ask(l.cancelP2pTitle, l.cancelP2pBody, danger: true)) await _act(() => api.postP2pOrdersByIdCancel(o.id));
                },
          child: Text(l.cancelOrder),
        ),
      ]);
    }
    if (!buy && o.status == P2pOrderStatus.paid) {
      out.addAll([
        BusyButton(
          label: l.releaseUsdt,
          busy: _busy,
          onPressed: () async {
            final ok = await _ask(l.releaseTitle(o.qty), l.releaseBody(Fmt.inr(o.amountInr), o.payee?.name ?? o.offer.merchant.name), check: l.releaseCheck);
            if (!ok || !mounted) return;
            final token = await reauthenticate(context, purpose: 'p2p_release');
            if (token == null) return;
            await _act(() => api.postP2pOrdersByIdRelease(o.id, reauthToken: token));
          },
        ),
        const SizedBox(height: NsSpace.s2),
      ]);
    }
    if (o.status == P2pOrderStatus.paid) {
      out.add(OutlinedButton.icon(onPressed: _busy ? null : _dispute, icon: const Icon(Icons.gavel_rounded), label: Text(l.openDispute)));
    }
    if (o.status == P2pOrderStatus.disputed) {
      out.addAll([Notice(l.disputeOpen), const SizedBox(height: NsSpace.s2), OutlinedButton.icon(onPressed: _busy ? null : () => _uploadProof(evidence: true), icon: const Icon(Icons.attach_file_rounded), label: Text(l.addEvidence))]);
    }
    return out;
  }
}

class _DisputeSheet extends StatefulWidget {
  const _DisputeSheet({required this.isBuyer});
  final bool isBuyer;
  @override
  State<_DisputeSheet> createState() => _DisputeSheetState();
}

class _DisputeSheetState extends State<_DisputeSheet> {
  late OpenDisputeRequestReason _reason = widget.isBuyer ? OpenDisputeRequestReason.notReleased : OpenDisputeRequestReason.notReceived;
  final _desc = TextEditingController();
  String? _error;

  @override
  void dispose() {
    _desc.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final reasons = {
      OpenDisputeRequestReason.notReceived: l.reasonNotReceived,
      OpenDisputeRequestReason.notReleased: l.reasonNotReleased,
      OpenDisputeRequestReason.wrongAmount: l.reasonWrongAmount,
      OpenDisputeRequestReason.thirdPartyPayment: l.reasonThirdParty,
      OpenDisputeRequestReason.other: l.reasonOther,
    };
    return Padding(
      padding: EdgeInsets.fromLTRB(NsSpace.s4, 0, NsSpace.s4, MediaQuery.viewInsetsOf(context).bottom + NsSpace.s4),
      child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Text(l.openDispute, style: context.text.titleLarge),
        const SizedBox(height: NsSpace.s3),
        DropdownButtonFormField<OpenDisputeRequestReason>(
          initialValue: _reason,
          isExpanded: true,
          decoration: InputDecoration(labelText: l.disputeReason),
          items: [for (final e in reasons.entries) DropdownMenuItem(value: e.key, child: Text(e.value))],
          onChanged: (v) => setState(() => _reason = v ?? _reason),
        ),
        const SizedBox(height: NsSpace.s3),
        TextField(controller: _desc, maxLines: 4, maxLength: 1000, decoration: InputDecoration(labelText: l.describeProblem, errorText: _error)),
        const SizedBox(height: NsSpace.s3),
        FilledButton(
          onPressed: () {
            if (_desc.text.trim().length < 10) {
              setState(() => _error = l.errDescription);
              return;
            }
            Navigator.pop(context, (_reason, _desc.text.trim()));
          },
          child: Text(l.openDispute),
        ),
      ]),
    );
  }
}

class _Bubble extends StatelessWidget {
  const _Bubble({required this.message});
  final P2pMessage message;
  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final m = message;
    final me = m.from == P2pMessageFrom.me;
    final system = m.from == P2pMessageFrom.system;
    final who = switch (m.from) {
      P2pMessageFrom.me => null,
      P2pMessageFrom.system => l.fromSystem,
      P2pMessageFrom.support => l.fromSupport,
      P2pMessageFrom.counterparty => l.fromCounterparty,
    };
    final bg = system
        ? context.ns.muted
        : me
            ? context.colors.primary.withValues(alpha: 0.16)
            : (m.from == P2pMessageFrom.support ? context.ns.gold.withValues(alpha: 0.18) : context.ns.card);
    return Align(
      alignment: system ? Alignment.center : (me ? Alignment.centerRight : Alignment.centerLeft),
      child: ConstrainedBox(
        constraints: BoxConstraints(maxWidth: MediaQuery.sizeOf(context).width * (system ? 0.95 : 0.78)),
        child: Container(
          margin: const EdgeInsets.symmetric(vertical: 4),
          padding: const EdgeInsets.symmetric(horizontal: NsSpace.s3, vertical: NsSpace.s2),
          decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(NsRadius.md), border: Border.all(color: context.ns.border)),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            if (who != null) Text(who, style: context.text.labelSmall?.copyWith(fontWeight: FontWeight.w700)),
            Text(m.text, style: context.text.bodyMedium),
            if (m.attachmentUrl != null) Row(mainAxisSize: MainAxisSize.min, children: [const Icon(Icons.attach_file_rounded, size: 14), Text(m.attachmentUrl!.split('/').last, style: context.text.bodySmall)]),
            Text(Fmt.time(m.at), style: context.text.labelSmall?.copyWith(color: context.ns.mutedForeground)),
          ]),
        ),
      ),
    );
  }
}
