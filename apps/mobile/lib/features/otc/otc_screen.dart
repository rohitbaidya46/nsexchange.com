import 'package:dio/dio.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../api/api_error.dart';
import '../../api/generated/models.g.dart';
import '../../config/site.dart';
import '../../core/format.dart';
import '../../core/validators.dart';
import '../../state/providers.dart';
import '../../theme/app_theme.dart';
import '../../theme/tokens.g.dart';
import '../../ui/app_shell.dart';
import '../../ui/common.dart';

final otcRequestsProvider = FutureProvider.autoDispose<List<OtcRequest>>((ref) => ref.watch(apiProvider).getOtcRequests());

class OtcScreen extends ConsumerWidget {
  const OtcScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final user = ref.watch(userProvider);
    final gate = GateCard.check(ref);
    return Scaffold(
      appBar: AppBar(title: Text(l.otcTitle)),
      body: SafeArea(
        child: gate ??
            ListView(padding: const EdgeInsets.all(NsSpace.s4), children: [
              Text(l.otcSub, style: context.text.bodyMedium?.copyWith(color: context.ns.mutedForeground)),
              const SizedBox(height: NsSpace.s4),
              switch (user!.otcAccess) {
                OtcAccess.none => const _ApplyForm(),
                OtcAccess.pending => Notice(l.otcPending),
                OtcAccess.approved => const _RequestForm(),
              },
              if (user.otcAccess == OtcAccess.approved) ...[
                const SizedBox(height: NsSpace.s4),
                Semantics(header: true, child: Text(l.yourRequests, style: context.text.titleMedium)),
                AsyncView(
                  value: ref.watch(otcRequestsProvider),
                  onRetry: () => ref.invalidate(otcRequestsProvider),
                  isEmpty: (x) => x.isEmpty,
                  empty: EmptyState(title: l.noHistory),
                  data: (list) => Column(children: [
                    for (final r in list)
                      ListTile(
                        contentPadding: EdgeInsets.zero,
                        title: Text('${r.side == Side.buy ? l.buy : l.sell} ${r.amountCurrency == OtcRequestAmountCurrency.inr ? Fmt.inr(r.amount) : Fmt.asset(r.amount, r.asset)} ${r.asset}'),
                        subtitle: Text(Fmt.dateTime(r.createdAt)),
                        trailing: StatusChip(switch (r.status) {
                          OtcStatus.submitted => l.otcStatusSubmitted,
                          OtcStatus.inReview => l.otcStatusInReview,
                          OtcStatus.quoted => l.otcStatusQuoted,
                          OtcStatus.settled => l.otcStatusSettled,
                          OtcStatus.declined => l.otcStatusDeclined,
                          OtcStatus.cancelled => l.statusCancelled,
                        }),
                      ),
                  ]),
                ),
              ],
              const SizedBox(height: NsSpace.s4),
              const RiskBanner(compact: true),
            ]),
      ),
    );
  }
}

class _ApplyForm extends ConsumerStatefulWidget {
  const _ApplyForm();
  @override
  ConsumerState<_ApplyForm> createState() => _ApplyFormState();
}

class _ApplyFormState extends ConsumerState<_ApplyForm> {
  final _volume = TextEditingController();
  final _notes = TextEditingController();
  OtcAccessRequestSourceOfFunds _source = OtcAccessRequestSourceOfFunds.businessIncome;
  OtcAccessRequestEntityType _entity = OtcAccessRequestEntityType.individual;
  String? _error;
  bool _busy = false;

  @override
  void dispose() {
    _volume.dispose();
    _notes.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final l = context.l10n;
    if ((double.tryParse(_volume.text) ?? 0) < Site.otcMinInr) {
      setState(() => _error = l.otcMin);
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final u = await ref.read(apiProvider).postOtcAccess(
            body: OtcAccessRequest(expectedMonthlyVolumeInr: _volume.text.trim(), sourceOfFunds: _source, entityType: _entity, notes: _notes.text.trim().isEmpty ? null : _notes.text.trim()),
          );
      ref.read(sessionProvider.notifier).setUser(u);
    } on DioException catch (e) {
      setState(() => _error = ApiException.from(e).message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return SectionCard(
      title: l.otcApply,
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        TextField(
          controller: _volume,
          keyboardType: TextInputType.number,
          inputFormatters: [FilteringTextInputFormatter.digitsOnly],
          onChanged: (_) => setState(() {}),
          decoration: InputDecoration(
            labelText: l.expectedVolume,
            prefixText: '₹ ',
            errorText: _error,
            helperText: _volume.text.isEmpty ? l.otcMin : Fmt.inrCompact(_volume.text),
          ),
        ),
        const SizedBox(height: NsSpace.s3),
        DropdownButtonFormField<OtcAccessRequestSourceOfFunds>(
          initialValue: _source,
          isExpanded: true,
          decoration: InputDecoration(labelText: l.sourceOfFunds),
          items: [
            for (final (v, t) in [
              (OtcAccessRequestSourceOfFunds.businessIncome, l.srcBusiness),
              (OtcAccessRequestSourceOfFunds.salarySavings, l.srcSalary),
              (OtcAccessRequestSourceOfFunds.investments, l.srcInvestments),
              (OtcAccessRequestSourceOfFunds.propertySale, l.srcProperty),
              (OtcAccessRequestSourceOfFunds.other, l.reasonOther),
            ])
              DropdownMenuItem(value: v, child: Text(t)),
          ],
          onChanged: (v) => setState(() => _source = v ?? _source),
        ),
        const SizedBox(height: NsSpace.s3),
        DropdownButtonFormField<OtcAccessRequestEntityType>(
          initialValue: _entity,
          isExpanded: true,
          decoration: InputDecoration(labelText: l.entityType),
          items: [
            for (final (v, t) in [
              (OtcAccessRequestEntityType.individual, l.entIndividual),
              (OtcAccessRequestEntityType.company, l.entCompany),
              (OtcAccessRequestEntityType.familyOffice, l.entFamilyOffice),
            ])
              DropdownMenuItem(value: v, child: Text(t)),
          ],
          onChanged: (v) => setState(() => _entity = v ?? _entity),
        ),
        const SizedBox(height: NsSpace.s3),
        TextField(controller: _notes, maxLines: 3, decoration: InputDecoration(labelText: '${l.notes} (${l.optional})')),
        const SizedBox(height: NsSpace.s4),
        BusyButton(label: l.submit, busy: _busy, onPressed: _submit),
      ]),
    );
  }
}

class _RequestForm extends ConsumerStatefulWidget {
  const _RequestForm();
  @override
  ConsumerState<_RequestForm> createState() => _RequestFormState();
}

class _RequestFormState extends ConsumerState<_RequestForm> {
  String _asset = 'USDT';
  Side _side = Side.buy;
  OtcRequestBodyAmountCurrency _currency = OtcRequestBodyAmountCurrency.inr;
  OtcRequestBodySettlement _settlement = OtcRequestBodySettlement.inrBank;
  final _amount = TextEditingController();
  late final _name = TextEditingController(text: ref.read(userProvider)?.name ?? '');
  final _phone = TextEditingController();
  final _notes = TextEditingController();
  Map<String, String> _errors = {};
  bool _busy = false;

  @override
  void dispose() {
    for (final c in [_amount, _name, _phone, _notes]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _submit() async {
    final l = context.l10n;
    setState(() => _errors = {
          if (!Validators.amount(_amount.text)) 'amount': l.errAmount
          else if (_currency == OtcRequestBodyAmountCurrency.inr && (double.tryParse(_amount.text) ?? 0) < Site.otcMinInr) 'amount': l.otcMin,
          if (!Validators.name(_name.text)) 'contactName': l.errName,
          if (!Validators.mobile(_phone.text)) 'contactPhone': l.errMobile,
        });
    if (_errors.isNotEmpty) return;
    setState(() => _busy = true);
    try {
      await ref.read(apiProvider).postOtcRequests(
            body: OtcRequestBody(
              asset: _asset,
              side: _side,
              amount: _amount.text.trim(),
              amountCurrency: _currency,
              settlement: _settlement,
              contactName: _name.text.trim(),
              contactPhone: '+91${Validators.normaliseMobile(_phone.text)}',
              notes: _notes.text.trim().isEmpty ? null : _notes.text.trim(),
            ),
          );
      if (!mounted) return;
      toast(context, l.otcSubmitted);
      _amount.clear();
      _notes.clear();
      ref.invalidate(otcRequestsProvider);
    } on DioException catch (e) {
      final err = ApiException.from(e);
      setState(() => _errors = err.fieldErrors.isEmpty ? {'amount': err.message} : err.fieldErrors);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return SectionCard(
      title: l.otcRequestQuote,
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        SegmentedButton<Side>(
          segments: [ButtonSegment(value: Side.buy, label: Text(l.buy)), ButtonSegment(value: Side.sell, label: Text(l.sell))],
          selected: {_side},
          onSelectionChanged: (s) => setState(() => _side = s.first),
        ),
        const SizedBox(height: NsSpace.s3),
        SegmentedButton<String>(
          segments: [for (final a in const ['BTC', 'ETH', 'USDT']) ButtonSegment(value: a, label: Text(a))],
          selected: {_asset},
          onSelectionChanged: (s) => setState(() => _asset = s.first),
        ),
        const SizedBox(height: NsSpace.s3),
        Row(children: [
          Expanded(
            child: TextField(
              controller: _amount,
              keyboardType: const TextInputType.numberWithOptions(decimal: true),
              inputFormatters: [FilteringTextInputFormatter.allow(RegExp(r'^\d*\.?\d*'))],
              decoration: InputDecoration(labelText: l.amount, errorText: _errors['amount'], errorMaxLines: 2),
            ),
          ),
          const SizedBox(width: NsSpace.s2),
          DropdownButton<OtcRequestBodyAmountCurrency>(
            value: _currency,
            items: [
              const DropdownMenuItem(value: OtcRequestBodyAmountCurrency.inr, child: Text('INR')),
              DropdownMenuItem(value: OtcRequestBodyAmountCurrency.asset, child: Text(_asset)),
            ],
            onChanged: (v) => setState(() => _currency = v ?? _currency),
          ),
        ]),
        const SizedBox(height: NsSpace.s3),
        DropdownButtonFormField<OtcRequestBodySettlement>(
          initialValue: _settlement,
          decoration: InputDecoration(labelText: l.settlement),
          items: [
            DropdownMenuItem(value: OtcRequestBodySettlement.inrBank, child: Text(l.settleBank)),
            DropdownMenuItem(value: OtcRequestBodySettlement.usdt, child: Text(l.settleUsdt)),
            DropdownMenuItem(value: OtcRequestBodySettlement.wallet, child: Text(l.settleWallet)),
          ],
          onChanged: (v) => setState(() => _settlement = v ?? _settlement),
        ),
        const SizedBox(height: NsSpace.s3),
        TextField(controller: _name, decoration: InputDecoration(labelText: l.contactName, errorText: _errors['contactName'])),
        const SizedBox(height: NsSpace.s3),
        TextField(
          controller: _phone,
          keyboardType: TextInputType.phone,
          decoration: InputDecoration(labelText: l.contactPhone, prefixText: '+91 ', errorText: _errors['contactPhone']),
        ),
        const SizedBox(height: NsSpace.s3),
        TextField(controller: _notes, maxLines: 2, decoration: InputDecoration(labelText: '${l.notes} (${l.optional})')),
        const SizedBox(height: NsSpace.s4),
        BusyButton(label: l.submit, busy: _busy, onPressed: _submit),
      ]),
    );
  }
}
