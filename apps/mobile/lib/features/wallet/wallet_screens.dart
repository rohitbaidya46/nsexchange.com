import 'package:dio/dio.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import 'package:material_ui/material_ui.dart';
import 'package:qr_flutter/qr_flutter.dart';

import '../../api/api_error.dart';
import '../../api/generated/models.g.dart';
import '../../core/format.dart';
import '../../core/security/device_security.dart';
import '../../core/validators.dart';
import '../../state/market.dart';
import '../../state/providers.dart';
import '../../theme/app_theme.dart';
import '../../theme/tokens.g.dart';
import '../../ui/app_shell.dart';
import '../../ui/common.dart';
import '../home/home_screen.dart' show hideBalancesProvider;

final inrDepositDetailsProvider = FutureProvider.autoDispose<InrDepositDetails>((ref) => ref.watch(apiProvider).getWalletInrDepositDetails());
final inrWithdrawInfoProvider = FutureProvider.autoDispose<InrWithdrawInfo>((ref) => ref.watch(apiProvider).getWalletInrWithdrawInfo());
final depositAddressProvider = FutureProvider.autoDispose.family<CryptoDepositAddress, (String, String)>(
    (ref, a) => ref.watch(apiProvider).getWalletCryptoByAssetAddress(a.$1, network: a.$2));
final whitelistProvider = FutureProvider.autoDispose<List<WhitelistAddress>>((ref) => ref.watch(apiProvider).getWalletWhitelist());
final vaspsProvider = FutureProvider<List<VaspExchange>>((ref) => ref.watch(apiProvider).getTravelRuleVasps());

// ------------------------------------------------------------------ balances

class WalletScreen extends ConsumerStatefulWidget {
  const WalletScreen({super.key});
  @override
  ConsumerState<WalletScreen> createState() => _WalletScreenState();
}

class _WalletScreenState extends ConsumerState<WalletScreen> {
  bool _hideZero = false;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final gate = GateCard.check(ref);
    final hidden = ref.watch(hideBalancesProvider);
    return Scaffold(
      appBar: AppBar(title: Text(l.walletTitle), actions: const [ShellActions()]),
      body: gate ??
          AsyncView(
            value: ref.watch(balancesProvider),
            onRetry: () => ref.invalidate(balancesProvider),
            data: (balances) {
              final total = balances.fold<double>(0, (s, b) => s + (double.tryParse(b.inrValue) ?? 0));
              final list = balances.where((b) => !_hideZero || (double.tryParse(b.inrValue) ?? 0) > 0).toList()
                ..sort((a, b) => (double.tryParse(b.inrValue) ?? 0).compareTo(double.tryParse(a.inrValue) ?? 0));
              return RefreshIndicator(
                onRefresh: () async => ref.invalidate(balancesProvider),
                child: ListView(padding: const EdgeInsets.all(NsSpace.s4), children: [
                  SectionCard(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Row(children: [
                        Expanded(child: Text(l.totalValue, style: context.text.bodyMedium?.copyWith(color: context.ns.mutedForeground))),
                        IconButton(
                          tooltip: hidden ? l.showBalances : l.hideBalances,
                          icon: Icon(hidden ? Icons.visibility_off_outlined : Icons.visibility_outlined, size: 20),
                          onPressed: () => ref.read(hideBalancesProvider.notifier).toggle(),
                        ),
                      ]),
                      Text(hidden ? '₹ ••••••' : Fmt.inr(total), style: context.text.headlineMedium?.copyWith(fontWeight: FontWeight.w700)),
                      const SizedBox(height: NsSpace.s3),
                      Row(children: [
                        Expanded(child: FilledButton(onPressed: () => context.push('/wallet/inr/deposit'), child: Text('${l.deposit} INR'))),
                        const SizedBox(width: NsSpace.s2),
                        Expanded(child: OutlinedButton(onPressed: () => context.push('/wallet/inr/withdraw'), child: Text('${l.withdraw} INR'))),
                      ]),
                      const SizedBox(height: NsSpace.s2),
                      Row(children: [
                        Expanded(child: OutlinedButton.icon(onPressed: () => context.push('/swap'), icon: const Icon(Icons.swap_horiz_rounded, size: 18), label: Text(l.swap))),
                        const SizedBox(width: NsSpace.s2),
                        Expanded(child: OutlinedButton.icon(onPressed: () => context.push('/sell'), icon: const Icon(Icons.account_balance_outlined, size: 18), label: Text(l.sellToBank))),
                      ]),
                    ]),
                  ),
                  const SizedBox(height: NsSpace.s3),
                  Row(children: [
                    Expanded(child: Semantics(header: true, child: Text(l.assets, style: context.text.titleMedium))),
                    Text(l.hideZero, style: context.text.bodySmall),
                    Switch(value: _hideZero, onChanged: (v) => setState(() => _hideZero = v)),
                  ]),
                  if (list.isEmpty) EmptyState(title: l.noBalances),
                  for (final b in list) _BalanceTile(balance: b, hidden: hidden),
                  const SizedBox(height: NsSpace.s3),
                  Text(l.escrowExplain, style: context.text.bodySmall?.copyWith(color: context.ns.mutedForeground)),
                  Text(l.inOrdersExplain, style: context.text.bodySmall?.copyWith(color: context.ns.mutedForeground)),
                  const SizedBox(height: NsSpace.s3),
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: const Icon(Icons.bookmark_border_rounded),
                    title: Text(l.whitelistTitle),
                    trailing: const Icon(Icons.chevron_right_rounded),
                    onTap: () => showModalBottomSheet<void>(context: context, showDragHandle: true, isScrollControlled: true, builder: (_) => const _WhitelistSheet()),
                  ),
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: const Icon(Icons.receipt_long_outlined),
                    title: Text(l.history),
                    trailing: const Icon(Icons.chevron_right_rounded),
                    onTap: () => context.push('/history?tab=deposits'),
                  ),
                ]),
              );
            },
          ),
    );
  }
}

class _BalanceTile extends StatelessWidget {
  const _BalanceTile({required this.balance, required this.hidden});
  final Balance balance;
  final bool hidden;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final b = balance;
    String v(String x) => hidden ? '••••' : Fmt.asset(x, b.asset);
    final total = (double.tryParse(b.available) ?? 0) + (double.tryParse(b.inEscrow) ?? 0) + (double.tryParse(b.inOrders) ?? 0);
    return Card(
      child: ExpansionTile(
        leading: AssetIcon(b.asset),
        title: Text(b.asset, style: context.text.titleSmall),
        subtitle: Text(hidden ? '₹ ••••' : '≈ ${Fmt.inr(b.inrValue)}'),
        trailing: Text(hidden ? '••••' : Fmt.asset(total, b.asset, symbol: false), style: context.text.titleSmall?.copyWith(fontFeatures: const [FontFeature.tabularFigures()])),
        childrenPadding: const EdgeInsets.fromLTRB(NsSpace.s4, 0, NsSpace.s4, NsSpace.s3),
        children: [
          KeyValueRow(l.available, v(b.available)),
          KeyValueRow(l.inEscrow, v(b.inEscrow)),
          KeyValueRow(l.inOrders, v(b.inOrders)),
          const SizedBox(height: NsSpace.s2),
          Row(children: [
            Expanded(child: FilledButton.tonal(onPressed: () => context.push(b.asset == 'INR' ? '/wallet/inr/deposit' : '/wallet/${b.asset}/deposit'), child: Text(l.deposit))),
            const SizedBox(width: NsSpace.s2),
            Expanded(child: OutlinedButton(onPressed: () => context.push(b.asset == 'INR' ? '/wallet/inr/withdraw' : '/wallet/${b.asset}/withdraw'), child: Text(l.withdraw))),
            if (b.asset != 'INR') ...[
              const SizedBox(width: NsSpace.s2),
              IconButton.outlined(tooltip: l.navTrade, onPressed: () => context.go('/trade/${b.asset}-INR'), icon: const Icon(Icons.candlestick_chart_outlined)),
            ],
          ]),
        ],
      ),
    );
  }
}

class _WhitelistSheet extends ConsumerWidget {
  const _WhitelistSheet();
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    return SafeArea(
      child: SizedBox(
        height: MediaQuery.sizeOf(context).height * 0.6,
        child: Column(children: [
          Padding(padding: const EdgeInsets.all(NsSpace.s4), child: Text(l.whitelistTitle, style: context.text.titleMedium)),
          Expanded(
            child: AsyncView(
              value: ref.watch(whitelistProvider),
              onRetry: () => ref.invalidate(whitelistProvider),
              isEmpty: (x) => x.isEmpty,
              empty: EmptyState(title: l.noWhitelist, icon: Icons.bookmark_border_rounded),
              data: (list) => ListView(children: [
                for (final w in list)
                  ListTile(
                    leading: AssetIcon(w.asset, size: 28),
                    title: Text(w.label),
                    subtitle: Text('${w.network} · ${Fmt.shortAddress(w.address)}'),
                    trailing: IconButton(
                      tooltip: l.removeAddress,
                      icon: const Icon(Icons.delete_outline_rounded),
                      onPressed: () async {
                        await guard(context, () => ref.read(apiProvider).deleteWalletWhitelistById(w.id));
                        ref.invalidate(whitelistProvider);
                      },
                    ),
                  ),
              ]),
            ),
          ),
        ]),
      ),
    );
  }
}

/// Wraps a wallet sub-page: login + KYC gate, scaffold.
class _WalletPage extends ConsumerWidget {
  const _WalletPage({required this.title, required this.child});
  final String title;
  final Widget child;
  @override
  Widget build(BuildContext context, WidgetRef ref) =>
      Scaffold(appBar: AppBar(title: Text(title)), body: SafeArea(child: GateCard.check(ref) ?? child));
}

// ------------------------------------------------------------------ INR deposit

class InrDepositScreen extends ConsumerStatefulWidget {
  const InrDepositScreen({super.key});
  @override
  ConsumerState<InrDepositScreen> createState() => _InrDepositScreenState();
}

class _InrDepositScreenState extends ConsumerState<InrDepositScreen> {
  final _utr = TextEditingController();
  final _amount = TextEditingController();
  Map<String, String> _errors = {};
  bool _busy = false;

  @override
  void dispose() {
    _utr.dispose();
    _amount.dispose();
    super.dispose();
  }

  Future<void> _report(InrDepositDetails d) async {
    final l = context.l10n;
    final min = double.tryParse(d.minDeposit) ?? 0;
    final amt = double.tryParse(_amount.text) ?? 0;
    setState(() => _errors = {
          if (!Validators.utrRe.hasMatch(_utr.text.trim())) 'utr': l.errUtr,
          if (!Validators.amount(_amount.text, decimals: 2) || amt < min) 'amount': '${l.minDeposit}: ${Fmt.inr(min)}',
        });
    if (_errors.isNotEmpty) return;
    setState(() => _busy = true);
    try {
      await ref.read(apiProvider).postWalletInrDeposits(body: InrDepositReportRequest(utr: _utr.text.trim().toUpperCase(), amount: _amount.text.trim()));
      if (!mounted) return;
      toast(context, l.depositReported);
      _utr.clear();
      _amount.clear();
    } on DioException catch (e) {
      final err = ApiException.from(e);
      setState(() => _errors = err.fieldErrors.isEmpty ? {'utr': err.message} : err.fieldErrors);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return _WalletPage(
      title: l.inrDepositTitle,
      child: AsyncView(
        value: ref.watch(inrDepositDetailsProvider),
        onRetry: () => ref.invalidate(inrDepositDetailsProvider),
        data: (d) => ListView(padding: const EdgeInsets.all(NsSpace.s4), children: [
          Text(l.inrDepositIntro),
          const SizedBox(height: NsSpace.s2),
          Text('${d.linkedBank.bankName} ${Fmt.account(d.linkedBank.accountLast4)} · ${d.linkedBank.holderName}', style: context.text.titleSmall),
          const SizedBox(height: NsSpace.s3),
          Notice(l.thirdPartyWarning, kind: NoticeKind.warning),
          const SizedBox(height: NsSpace.s3),
          SectionCard(
            child: Column(children: [
              KeyValueRow(l.beneficiary, d.beneficiaryName, copyable: true),
              KeyValueRow(l.accountNumber, d.virtualAccountNumber, copyable: true),
              KeyValueRow(l.ifsc, d.ifsc, copyable: true),
              KeyValueRow(l.bank, d.bankName),
              KeyValueRow(l.modes, d.modes.map((m) => m.value).join(' · ')),
              KeyValueRow(l.minDeposit, Fmt.inr(d.minDeposit)),
            ]),
          ),
          const SizedBox(height: NsSpace.s4),
          SectionCard(
            title: l.reportDeposit,
            child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              Text(l.reportDepositSub, style: context.text.bodySmall),
              const SizedBox(height: NsSpace.s3),
              TextField(
                controller: _amount,
                keyboardType: const TextInputType.numberWithOptions(decimal: true),
                inputFormatters: [FilteringTextInputFormatter.allow(RegExp(r'^\d*\.?\d{0,2}'))],
                decoration: InputDecoration(labelText: l.amount, prefixText: '₹ ', errorText: _errors['amount']),
              ),
              const SizedBox(height: NsSpace.s3),
              TextField(
                controller: _utr,
                textCapitalization: TextCapitalization.characters,
                inputFormatters: [FilteringTextInputFormatter.allow(RegExp('[A-Za-z0-9]')), LengthLimitingTextInputFormatter(22)],
                decoration: InputDecoration(labelText: l.utr, errorText: _errors['utr']),
              ),
              const SizedBox(height: NsSpace.s3),
              BusyButton(label: l.submit, busy: _busy, onPressed: () => _report(d)),
            ]),
          ),
        ]),
      ),
    );
  }
}

// ------------------------------------------------------------------ INR withdraw

/// Email/SMS code field with a send button, used by withdrawals.
class OtpSendField extends ConsumerStatefulWidget {
  const OtpSendField({super.key, required this.controller, required this.purpose, this.errorText});
  final TextEditingController controller;
  final SendOtpRequestPurpose purpose;
  final String? errorText;
  @override
  ConsumerState<OtpSendField> createState() => _OtpSendFieldState();
}

class _OtpSendFieldState extends ConsumerState<OtpSendField> {
  bool _sent = false;
  bool _busy = false;
  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Expanded(child: CodeField(controller: widget.controller, label: l.emailSmsCode, errorText: widget.errorText, sms: true)),
      const SizedBox(width: NsSpace.s2),
      Padding(
        padding: const EdgeInsets.only(top: NsSpace.s2),
        child: TextButton(
          onPressed: _busy
              ? null
              : () async {
                  setState(() => _busy = true);
                  final r = await guard(context, () => ref.read(apiProvider).postAuthOtpSend(body: SendOtpRequest(purpose: widget.purpose, channel: SendOtpRequestChannel.email)));
                  if (!mounted) return;
                  setState(() {
                    _busy = false;
                    _sent = r != null || _sent;
                  });
                  if (r != null && context.mounted) toast(context, l.codeSent);
                },
          child: Text(_sent ? l.resendCode : l.sendCode),
        ),
      ),
    ]);
  }
}

class InrWithdrawScreen extends ConsumerStatefulWidget {
  const InrWithdrawScreen({super.key});
  @override
  ConsumerState<InrWithdrawScreen> createState() => _InrWithdrawScreenState();
}

class _InrWithdrawScreenState extends ConsumerState<InrWithdrawScreen> {
  final _amount = TextEditingController();
  final _otp = TextEditingController();
  final _totp = TextEditingController();
  Map<String, String> _errors = {};
  bool _busy = false;

  @override
  void dispose() {
    _amount.dispose();
    _otp.dispose();
    _totp.dispose();
    super.dispose();
  }

  Future<void> _submit(InrWithdrawInfo info) async {
    final l = context.l10n;
    final avail = double.tryParse(balanceOf(ref.read(balancesProvider).value, 'INR')?.available ?? '') ?? 0;
    final amt = double.tryParse(_amount.text) ?? 0;
    final min = double.tryParse(info.minAmount) ?? 0;
    setState(() => _errors = {
          if (!Validators.amount(_amount.text, decimals: 2)) 'amount': l.errAmount
          else if (amt < min) 'amount': '${l.minAmount}: ${Fmt.inr(min)}'
          else if (amt > avail) 'amount': l.errInsufficient('INR'),
          if (!Validators.code6(_otp.text)) 'otp': l.errCode,
          if (!Validators.code6(_totp.text)) 'totp': l.errCode,
        });
    if (_errors.isNotEmpty) return;
    setState(() => _busy = true);
    try {
      final api = ref.read(apiProvider);
      // Step-up and the withdrawal use the same authenticator code, so the user types it once.
      final reauth = await api.postAuthReauth(body: ReauthRequest(totp: _totp.text.trim(), purpose: 'inr_withdrawal'));
      await api.postWalletInrWithdrawals(
        body: InrWithdrawRequest(amount: _amount.text.trim(), bankAccountId: info.bank.id, totp: _totp.text.trim(), otp: _otp.text.trim()),
        reauthToken: reauth.reauthToken,
      );
      if (!mounted) return;
      toast(context, l.withdrawalSubmitted);
      ref.invalidate(balancesProvider);
      popOr(context, '/wallet');
    } on DioException catch (e) {
      final err = ApiException.from(e);
      setState(() => _errors = err.fieldErrors.isEmpty ? {err.code.contains('totp') ? 'totp' : 'amount': err.message} : err.fieldErrors);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final avail = balanceOf(ref.watch(balancesProvider).value, 'INR')?.available;
    return _WalletPage(
      title: l.inrWithdrawTitle,
      child: AsyncView(
        value: ref.watch(inrWithdrawInfoProvider),
        onRetry: () => ref.invalidate(inrWithdrawInfoProvider),
        data: (info) {
          final amt = double.tryParse(_amount.text) ?? 0;
          final fee = double.tryParse(info.fee) ?? 0;
          return ListView(padding: const EdgeInsets.all(NsSpace.s4), children: [
            SectionCard(
              title: l.withdrawTo,
              child: Column(children: [
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading: const Icon(Icons.account_balance_outlined),
                  title: Text('${info.bank.bankName} ${Fmt.account(info.bank.accountLast4)}'),
                  subtitle: Text('${info.bank.holderName} · ${info.bank.ifsc}'),
                  trailing: info.bank.verified ? Icon(Icons.verified_rounded, color: context.ns.up) : null,
                ),
                KeyValueRow(l.withdrawFee, Fmt.inr(info.fee)),
                KeyValueRow(l.minAmount, Fmt.inr(info.minAmount)),
                KeyValueRow(l.dailyLimit, Fmt.inr(info.maxDaily)),
                KeyValueRow(l.processingTime, info.processingTime),
              ]),
            ),
            const SizedBox(height: NsSpace.s4),
            TextField(
              controller: _amount,
              keyboardType: const TextInputType.numberWithOptions(decimal: true),
              inputFormatters: [FilteringTextInputFormatter.allow(RegExp(r'^\d*\.?\d{0,2}'))],
              onChanged: (_) => setState(() {}),
              decoration: InputDecoration(
                labelText: l.amount,
                prefixText: '₹ ',
                errorText: _errors['amount'],
                helperText: '${l.available}: ${Fmt.inr(avail)}',
                suffixIcon: TextButton(onPressed: () => setState(() => _amount.text = avail ?? ''), child: Text(l.max)),
              ),
            ),
            if (amt > 0) ...[const SizedBox(height: NsSpace.s2), KeyValueRow(l.youWillReceive, Fmt.inr(amt - fee < 0 ? 0 : amt - fee), emphasis: true)],
            const SizedBox(height: NsSpace.s3),
            OtpSendField(controller: _otp, purpose: SendOtpRequestPurpose.inrWithdrawal, errorText: _errors['otp']),
            const SizedBox(height: NsSpace.s3),
            CodeField(controller: _totp, label: l.totpTitle, errorText: _errors['totp']),
            const SizedBox(height: NsSpace.s4),
            BusyButton(label: l.withdraw, busy: _busy, onPressed: () => _submit(info)),
          ]);
        },
      ),
    );
  }
}

// ------------------------------------------------------------------ crypto deposit

class CryptoDepositScreen extends ConsumerStatefulWidget {
  const CryptoDepositScreen({super.key, required this.asset});
  final String asset;
  @override
  ConsumerState<CryptoDepositScreen> createState() => _CryptoDepositScreenState();
}

class _CryptoDepositScreenState extends ConsumerState<CryptoDepositScreen> {
  String? _network;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return _WalletPage(
      title: l.cryptoDepositTitle(widget.asset),
      child: AsyncView(
        value: ref.watch(assetsProvider),
        onRetry: () => ref.invalidate(assetsProvider),
        data: (assets) {
          final a = assets.where((x) => x.symbol == widget.asset).firstOrNull;
          if (a == null || a.networks.isEmpty) return EmptyState(title: l.noResults(widget.asset));
          final net = a.networks.firstWhere((n) => n.id == _network, orElse: () => a.networks.first);
          return ListView(padding: const EdgeInsets.all(NsSpace.s4), children: [
            _NetworkPicker(networks: a.networks, selected: net.id, onChanged: (id) => setState(() => _network = id)),
            const SizedBox(height: NsSpace.s3),
            Notice(l.networkWarning(widget.asset, net.name), kind: NoticeKind.warning),
            const SizedBox(height: NsSpace.s3),
            if (!net.depositEnabled)
              Notice(l.depositDisabled, kind: NoticeKind.danger)
            else
              AsyncView(
                value: ref.watch(depositAddressProvider((widget.asset, net.id))),
                onRetry: () => ref.invalidate(depositAddressProvider((widget.asset, net.id))),
                data: (addr) => SectionCard(
                  child: Column(children: [
                    Container(
                      color: Colors.white,
                      padding: const EdgeInsets.all(NsSpace.s3),
                      child: Semantics(label: '${l.address} QR', child: QrImageView(data: addr.address, size: 200)),
                    ),
                    const SizedBox(height: NsSpace.s3),
                    Text(l.address, style: context.text.labelMedium),
                    Row(children: [
                      Expanded(child: SelectableText(addr.address, style: context.text.bodyMedium?.copyWith(fontFamily: 'monospace'))),
                      CopyButton(value: addr.address),
                    ]),
                    if (addr.memo != null) ...[
                      const SizedBox(height: NsSpace.s3),
                      Notice(l.memoWarning(net.memoLabel ?? l.memo), kind: NoticeKind.danger),
                      const SizedBox(height: NsSpace.s2),
                      Row(children: [
                        Expanded(child: Text('${net.memoLabel ?? l.memo}: ${addr.memo}', style: context.text.titleMedium)),
                        CopyButton(value: addr.memo!),
                      ]),
                    ],
                    const Divider(height: NsSpace.s6),
                    KeyValueRow(l.minDeposit, Fmt.asset(addr.minDeposit, widget.asset)),
                    Text(l.confirmationsNeeded('${addr.confirmations}'), style: context.text.bodySmall),
                  ]),
                ),
              ),
          ]);
        },
      ),
    );
  }
}

class _NetworkPicker extends StatelessWidget {
  const _NetworkPicker({required this.networks, required this.selected, required this.onChanged});
  final List<Network> networks;
  final String selected;
  final ValueChanged<String> onChanged;
  @override
  Widget build(BuildContext context) => DropdownButtonFormField<String>(
        initialValue: selected,
        decoration: InputDecoration(labelText: context.l10n.network),
        items: [for (final n in networks) DropdownMenuItem(value: n.id, child: Text('${n.name} (${n.id})'))],
        onChanged: (v) => v == null ? null : onChanged(v),
      );
}

// ------------------------------------------------------------------ crypto withdraw (Travel Rule)

enum _Dest { exchange, selfHosted }

enum _Proof { signature, screenshot }

class CryptoWithdrawScreen extends ConsumerStatefulWidget {
  const CryptoWithdrawScreen({super.key, required this.asset});
  final String asset;
  @override
  ConsumerState<CryptoWithdrawScreen> createState() => _CryptoWithdrawScreenState();
}

class _CryptoWithdrawScreenState extends ConsumerState<CryptoWithdrawScreen> {
  int _step = 0;
  String? _network;
  final _address = TextEditingController();
  final _memo = TextEditingController();
  final _amount = TextEditingController();
  _Dest _dest = _Dest.exchange;
  String? _exchangeId;
  final _beneficiary = TextEditingController();
  bool _declaration = false;
  _Proof _proof = _Proof.signature;
  final _signature = TextEditingController();
  String? _fileId;
  bool _uploading = false;
  bool _save = false;
  final _label = TextEditingController();
  final _otp = TextEditingController();
  final _totp = TextEditingController();
  Map<String, String> _errors = {};
  bool _busy = false;

  @override
  void dispose() {
    for (final c in [_address, _memo, _amount, _beneficiary, _signature, _label, _otp, _totp]) {
      c.dispose();
    }
    super.dispose();
  }

  String get _proofMessage => 'I own the ${widget.asset} address ${_address.text.trim()} — NS Exchange';

  bool _validateDetails(Network net) {
    final l = context.l10n;
    final avail = double.tryParse(balanceOf(ref.read(balancesProvider).value, widget.asset)?.available ?? '') ?? 0;
    final amt = double.tryParse(_amount.text) ?? 0;
    final re = net.addressRegex == null ? null : RegExp(net.addressRegex!);
    setState(() => _errors = {
          if (_address.text.trim().isEmpty || (re != null && !re.hasMatch(_address.text.trim()))) 'address': l.errAddress(net.name),
          if (net.requiresMemo && _memo.text.trim().isEmpty) 'memo': l.errRequired,
          if (!Validators.amount(_amount.text)) 'amount': l.errAmount
          else if (amt < (double.tryParse(net.minWithdraw) ?? 0)) 'amount': '${l.minAmount}: ${Fmt.asset(net.minWithdraw, widget.asset)}'
          else if (amt > avail) 'amount': l.errInsufficient(widget.asset),
        });
    return _errors.isEmpty;
  }

  bool _validateTravelRule() {
    final l = context.l10n;
    setState(() => _errors = _dest == _Dest.exchange
        ? {
            if (_exchangeId == null) 'exchange': l.errRequired,
            if (!Validators.name(_beneficiary.text)) 'beneficiary': l.errName,
          }
        : {
            if (!_declaration) 'declaration': l.errAccept,
            if (_proof == _Proof.signature && _signature.text.trim().length < 20) 'signature': l.errRequired,
            if (_proof == _Proof.screenshot && _fileId == null) 'screenshot': l.errRequired,
            if (_save && _label.text.trim().isEmpty) 'label': l.errRequired,
          });
    return _errors.isEmpty;
  }

  Future<void> _pickScreenshot() async {
    final img = await ImagePicker().pickImage(source: ImageSource.gallery, maxWidth: 2000, imageQuality: 85);
    if (img == null || !mounted) return;
    setState(() => _uploading = true);
    final r = await guard(context, () async => ref.read(apiProvider).postWalletOwnershipProofs(file: MultipartFile.fromBytes(await img.readAsBytes(), filename: img.name)));
    if (mounted) {
      setState(() {
        _uploading = false;
        if (r != null) _fileId = r.fileId;
      });
    }
  }

  TravelRuleDestination _travelRule() => _dest == _Dest.exchange
      ? TravelRuleDestinationExchange(exchangeId: _exchangeId!, beneficiaryName: _beneficiary.text.trim())
      : TravelRuleDestinationSelfHosted(
          declarationAccepted: true,
          ownershipProof: _proof == _Proof.signature ? OwnershipProofSignature(message: _proofMessage, signature: _signature.text.trim()) : OwnershipProofScreenshot(fileId: _fileId!),
        );

  Future<void> _submit(Network net) async {
    final l = context.l10n;
    setState(() => _errors = {if (!Validators.code6(_otp.text)) 'otp': l.errCode, if (!Validators.code6(_totp.text)) 'totp': l.errCode});
    if (_errors.isNotEmpty) return;
    setState(() => _busy = true);
    try {
      final api = ref.read(apiProvider);
      final reauth = await api.postAuthReauth(body: ReauthRequest(totp: _totp.text.trim(), purpose: 'withdrawal'));
      await api.postWalletCryptoWithdrawals(
        body: CryptoWithdrawRequest(
          asset: widget.asset,
          network: net.id,
          address: _address.text.trim(),
          memo: net.requiresMemo ? _memo.text.trim() : null,
          amount: _amount.text.trim(),
          travelRule: _travelRule(),
          saveToWhitelist: _save ? true : null,
          whitelistLabel: _save ? _label.text.trim() : null,
          totp: _totp.text.trim(),
          otp: _otp.text.trim(),
        ),
        reauthToken: reauth.reauthToken,
      );
      if (!mounted) return;
      toast(context, l.withdrawalSubmitted);
      ref.invalidate(balancesProvider);
      popOr(context, '/wallet');
    } on DioException catch (e) {
      final err = ApiException.from(e);
      setState(() {
        _errors = err.fieldErrors.isEmpty ? {'otp': err.message} : err.fieldErrors;
        if (_errors.keys.any((k) => const ['address', 'amount', 'memo'].contains(k))) _step = 0;
      });
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final security = ref.watch(deviceSecurityProvider);
    return _WalletPage(
      title: l.cryptoWithdrawTitle(widget.asset),
      child: AsyncView(
        value: ref.watch(assetsProvider),
        onRetry: () => ref.invalidate(assetsProvider),
        data: (assets) {
          final a = assets.where((x) => x.symbol == widget.asset).firstOrNull;
          if (a == null || a.networks.isEmpty) return EmptyState(title: l.noResults(widget.asset));
          final net = a.networks.firstWhere((n) => n.id == _network, orElse: () => a.networks.first);
          final avail = balanceOf(ref.watch(balancesProvider).value, widget.asset)?.available;
          final amt = double.tryParse(_amount.text) ?? 0;
          final fee = double.tryParse(net.withdrawFee) ?? 0;
          final steps = [
            // 1. details
            Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              _NetworkPicker(networks: a.networks, selected: net.id, onChanged: (id) => setState(() => _network = id)),
              if (!net.withdrawEnabled) ...[const SizedBox(height: NsSpace.s3), Notice(l.withdrawDisabled, kind: NoticeKind.danger)],
              const SizedBox(height: NsSpace.s3),
              TextField(
                controller: _address,
                autocorrect: false,
                decoration: InputDecoration(
                  labelText: l.address,
                  errorText: _errors['address'],
                  suffixIcon: Row(mainAxisSize: MainAxisSize.min, children: [
                    IconButton(
                      tooltip: l.pasteAddress,
                      icon: const Icon(Icons.content_paste_rounded),
                      onPressed: () async {
                        final d = await Clipboard.getData(Clipboard.kTextPlain);
                        if (d?.text != null) setState(() => _address.text = d!.text!.trim());
                      },
                    ),
                    IconButton(tooltip: l.fromWhitelist, icon: const Icon(Icons.bookmark_border_rounded), onPressed: () => _pickSaved(net)),
                  ]),
                ),
              ),
              if (net.requiresMemo) ...[
                const SizedBox(height: NsSpace.s3),
                TextField(controller: _memo, decoration: InputDecoration(labelText: net.memoLabel ?? l.memo, errorText: _errors['memo'])),
              ],
              const SizedBox(height: NsSpace.s3),
              TextField(
                controller: _amount,
                keyboardType: const TextInputType.numberWithOptions(decimal: true),
                inputFormatters: [FilteringTextInputFormatter.allow(RegExp(r'^\d*\.?\d*'))],
                onChanged: (_) => setState(() {}),
                decoration: InputDecoration(
                  labelText: l.amount,
                  suffixText: widget.asset,
                  errorText: _errors['amount'],
                  helperText: '${l.available}: ${Fmt.asset(avail, widget.asset)}',
                  suffixIcon: TextButton(onPressed: () => setState(() => _amount.text = avail ?? ''), child: Text(l.max)),
                ),
              ),
              const SizedBox(height: NsSpace.s2),
              KeyValueRow(l.networkFee, Fmt.asset(fee, widget.asset)),
              KeyValueRow(l.minAmount, Fmt.asset(net.minWithdraw, widget.asset)),
              if (amt > 0) KeyValueRow(l.youWillReceive, Fmt.asset(amt - fee < 0 ? 0 : amt - fee, widget.asset), emphasis: true),
              const SizedBox(height: NsSpace.s4),
              FilledButton(onPressed: net.withdrawEnabled ? () => _validateDetails(net) ? setState(() => _step = 1) : null : null, child: Text(l.next)),
            ]),
            // 2. Travel Rule
            Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              Text(l.travelRuleTitle, style: context.text.titleMedium),
              const SizedBox(height: NsSpace.s1),
              Text(l.travelRuleSub, style: context.text.bodySmall),
              const SizedBox(height: NsSpace.s3),
              SegmentedButton<_Dest>(
                segments: [ButtonSegment(value: _Dest.exchange, label: Text(l.toExchange)), ButtonSegment(value: _Dest.selfHosted, label: Text(l.toSelfHosted))],
                selected: {_dest},
                onSelectionChanged: (s) => setState(() {
                  _dest = s.first;
                  _errors = {};
                }),
              ),
              const SizedBox(height: NsSpace.s3),
              if (_dest == _Dest.exchange) ...[
                AsyncView(
                  value: ref.watch(vaspsProvider),
                  onRetry: () => ref.invalidate(vaspsProvider),
                  data: (vasps) => DropdownButtonFormField<String>(
                    initialValue: _exchangeId,
                    isExpanded: true,
                    decoration: InputDecoration(labelText: l.exchangeName, errorText: _errors['exchange']),
                    items: [for (final v in vasps) DropdownMenuItem(value: v.id, child: Text('${v.name} · ${v.country}'))],
                    onChanged: (v) => setState(() => _exchangeId = v),
                  ),
                ),
                const SizedBox(height: NsSpace.s3),
                TextField(
                  controller: _beneficiary,
                  textCapitalization: TextCapitalization.words,
                  decoration: InputDecoration(labelText: l.beneficiaryName, errorText: _errors['beneficiary']),
                ),
              ] else ...[
                CheckboxListTile(
                  value: _declaration,
                  contentPadding: EdgeInsets.zero,
                  controlAffinity: ListTileControlAffinity.leading,
                  onChanged: (v) => setState(() => _declaration = v ?? false),
                  title: Text(l.selfHostedDeclaration, style: context.text.bodySmall),
                  subtitle: _errors['declaration'] == null ? null : Text(_errors['declaration']!, style: TextStyle(color: context.colors.error)),
                ),
                Text(l.ownershipProof, style: context.text.titleSmall),
                const SizedBox(height: NsSpace.s2),
                SegmentedButton<_Proof>(
                  segments: [ButtonSegment(value: _Proof.signature, label: Text(l.proofSignature)), ButtonSegment(value: _Proof.screenshot, label: Text(l.proofScreenshot))],
                  selected: {_proof},
                  onSelectionChanged: (s) => setState(() => _proof = s.first),
                ),
                const SizedBox(height: NsSpace.s3),
                if (_proof == _Proof.signature) ...[
                  Text(l.signThisMessage, style: context.text.bodySmall),
                  Row(children: [Expanded(child: SelectableText(_proofMessage, style: context.text.bodySmall?.copyWith(fontFamily: 'monospace'))), CopyButton(value: _proofMessage)]),
                  TextField(controller: _signature, maxLines: 3, decoration: InputDecoration(labelText: l.signature, errorText: _errors['signature'])),
                ] else ...[
                  Text(l.uploadScreenshot, style: context.text.bodySmall),
                  const SizedBox(height: NsSpace.s2),
                  OutlinedButton.icon(
                    onPressed: _uploading ? null : _pickScreenshot,
                    icon: _uploading
                        ? const SizedBox.square(dimension: 18, child: CircularProgressIndicator(strokeWidth: 2))
                        : Icon(_fileId == null ? Icons.upload_file_rounded : Icons.check_circle_rounded, color: _fileId == null ? null : context.ns.up),
                    label: Text(_fileId == null ? l.chooseImage : l.uploaded),
                  ),
                  if (_errors['screenshot'] != null) Text(_errors['screenshot']!, style: TextStyle(color: context.colors.error)),
                ],
                SwitchListTile(contentPadding: EdgeInsets.zero, value: _save, onChanged: (v) => setState(() => _save = v), title: Text(l.saveToWhitelist)),
                if (_save) TextField(controller: _label, decoration: InputDecoration(labelText: l.whitelistLabel, errorText: _errors['label'])),
              ],
              const SizedBox(height: NsSpace.s4),
              Row(children: [
                Expanded(child: OutlinedButton(onPressed: () => setState(() => _step = 0), child: Text(l.back))),
                const SizedBox(width: NsSpace.s2),
                Expanded(child: FilledButton(onPressed: () => _validateTravelRule() ? setState(() => _step = 2) : null, child: Text(l.next))),
              ]),
            ]),
            // 3. review + 2FA + OTP
            SecureScreen(
              security: security,
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                Text(l.reviewWithdrawal, style: context.text.titleMedium),
                const SizedBox(height: NsSpace.s2),
                KeyValueRow(l.network, net.name),
                KeyValueRow(l.address, Fmt.shortAddress(_address.text.trim(), head: 10, tail: 8)),
                if (net.requiresMemo) KeyValueRow(net.memoLabel ?? l.memo, _memo.text.trim()),
                KeyValueRow(l.amount, Fmt.asset(_amount.text, widget.asset)),
                KeyValueRow(l.networkFee, Fmt.asset(fee, widget.asset)),
                KeyValueRow(l.youWillReceive, Fmt.asset(amt - fee < 0 ? 0 : amt - fee, widget.asset), emphasis: true),
                KeyValueRow(l.travelRuleTitle, _dest == _Dest.exchange ? '${l.toExchange}: ${_beneficiary.text.trim()}' : l.toSelfHosted),
                const SizedBox(height: NsSpace.s3),
                Notice(l.withdrawIrreversible, kind: NoticeKind.warning),
                const SizedBox(height: NsSpace.s3),
                OtpSendField(controller: _otp, purpose: SendOtpRequestPurpose.withdrawal, errorText: _errors['otp']),
                const SizedBox(height: NsSpace.s3),
                CodeField(controller: _totp, label: l.totpTitle, errorText: _errors['totp']),
                const SizedBox(height: NsSpace.s4),
                Row(children: [
                  Expanded(child: OutlinedButton(onPressed: () => setState(() => _step = 1), child: Text(l.back))),
                  const SizedBox(width: NsSpace.s2),
                  Expanded(child: BusyButton(label: l.withdraw, busy: _busy, onPressed: () => _submit(net))),
                ]),
              ]),
            ),
          ];
          return ListView(padding: const EdgeInsets.all(NsSpace.s4), children: [
            Text(l.step('${_step + 1}', '3'), style: context.text.labelMedium?.copyWith(color: context.ns.mutedForeground)),
            const SizedBox(height: NsSpace.s1),
            LinearProgressIndicator(value: (_step + 1) / 3),
            const SizedBox(height: NsSpace.s4),
            steps[_step],
          ]);
        },
      ),
    );
  }

  Future<void> _pickSaved(Network net) async {
    final list = await guard(context, () => ref.read(apiProvider).getWalletWhitelist());
    if (list == null || !mounted) return;
    final mine = list.where((w) => w.asset == widget.asset && w.network == net.id).toList();
    final picked = await showModalBottomSheet<WhitelistAddress>(
      context: context,
      showDragHandle: true,
      builder: (c) => SafeArea(
        child: mine.isEmpty
            ? EmptyState(title: c.l10n.noWhitelist)
            : ListView(shrinkWrap: true, children: [
                for (final w in mine) ListTile(title: Text(w.label), subtitle: Text(Fmt.shortAddress(w.address, head: 10, tail: 8)), onTap: () => Navigator.pop(c, w)),
              ]),
      ),
    );
    if (picked == null) return;
    setState(() {
      _address.text = picked.address;
      _memo.text = picked.memo ?? '';
      // A saved address has already passed the Travel Rule self-hosted check.
    });
  }
}
