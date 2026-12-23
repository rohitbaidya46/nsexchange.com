import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../api/api_error.dart';
import '../../api/generated/models.g.dart';
import '../../config/site.dart';
import '../../core/format.dart';
import '../../core/validators.dart';
import '../../state/market.dart';
import '../../state/providers.dart';
import '../../theme/app_theme.dart';
import '../../theme/tokens.g.dart';
import '../../ui/common.dart';
import '../../ui/settings_sheet.dart';
import '../auth/reauth.dart';
import '../p2p/p2p_screens.dart' show upiIdsProvider;
import '../sell/sell_screens.dart' show bankAccountsProvider;

final profileProvider = FutureProvider.autoDispose<Profile>((ref) => ref.watch(apiProvider).getAccountProfile());
final sessionsProvider = FutureProvider.autoDispose<List<Session>>((ref) => ref.watch(apiProvider).getAccountSessions());
final securityEventsProvider = FutureProvider.autoDispose<List<SecurityEvent>>((ref) => ref.watch(apiProvider).getAccountSecurityEvents());
final apiKeysProvider = FutureProvider.autoDispose<List<ApiKey>>((ref) => ref.watch(apiProvider).getAccountApiKeys());
final notificationSettingsProvider = FutureProvider.autoDispose<NotificationSettings>((ref) => ref.watch(apiProvider).getAccountNotifications());

String kycStatusLabel(BuildContext context, KycStatus s) {
  final l = context.l10n;
  return switch (s) {
    KycStatus.notStarted => l.kycNotStarted,
    KycStatus.inProgress => l.kycInProgress,
    KycStatus.pending => l.kycPending,
    KycStatus.approved => l.kycApproved,
    KycStatus.rejected => l.kycRejected,
    KycStatus.reKycDue => l.kycReKycDue,
  };
}

Color kycStatusColor(BuildContext context, KycStatus s) => switch (s) {
      KycStatus.approved => context.ns.up,
      KycStatus.rejected => context.colors.error,
      KycStatus.pending || KycStatus.reKycDue => context.ns.warning,
      _ => context.ns.mutedForeground,
    };

class AccountScreen extends ConsumerWidget {
  const AccountScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final user = ref.watch(userProvider);
    final env = ref.watch(envProvider);
    if (user == null) return const Scaffold(body: LoadingState());
    Widget tile(IconData icon, String title, String route, {Widget? trailing, String? subtitle}) => ListTile(
          leading: Icon(icon),
          title: Text(title),
          subtitle: subtitle == null ? null : Text(subtitle),
          trailing: trailing ?? const Icon(Icons.chevron_right_rounded),
          onTap: () => context.push(route),
        );
    return Scaffold(
      appBar: AppBar(title: Text(l.accountTitle)),
      body: ListView(children: [
        AsyncView(
          value: ref.watch(profileProvider),
          onRetry: () => ref.invalidate(profileProvider),
          data: (p) => ListTile(
            contentPadding: const EdgeInsets.all(NsSpace.s4),
            leading: CircleAvatar(radius: 28, child: Text(p.name.isEmpty ? '?' : p.name.substring(0, 1), style: context.text.titleLarge)),
            title: Text(p.name.isEmpty ? Fmt.maskEmail(p.email) : p.name, style: context.text.titleMedium),
            subtitle: Text([
              if (p.email != null) Fmt.maskEmail(p.email),
              if (p.mobile != null) Fmt.maskPhone(p.mobile),
              if (p.panLast4 != null) 'PAN ${Fmt.maskLast4('XXXXXX${p.panLast4}')}',
              l.memberSince(Fmt.date(p.createdAt)),
            ].join('\n')),
            isThreeLine: true,
          ),
        ),
        tile(Icons.verified_user_outlined, l.kycStatus, '/kyc', trailing: StatusChip(kycStatusLabel(context, user.kycStatus), color: kycStatusColor(context, user.kycStatus))),
        tile(Icons.shield_outlined, l.security, '/account/security', subtitle: l.twoFaOn),
        tile(Icons.account_balance_outlined, l.paymentMethods, '/account/payments'),
        tile(Icons.devices_rounded, l.sessions, '/account/sessions'),
        tile(Icons.notifications_none_rounded, l.notificationSettings, '/account/notifications'),
        ListTile(
          leading: const Icon(Icons.translate_rounded),
          title: Text(l.appSettings),
          trailing: const Icon(Icons.chevron_right_rounded),
          onTap: () => showModalBottomSheet<void>(context: context, showDragHandle: true, builder: (_) => const SettingsSheet()),
        ),
        const Divider(),
        tile(Icons.receipt_long_outlined, l.historyTitle, '/history'),
        tile(Icons.help_outline_rounded, l.helpTitle, '/help'),
        tile(Icons.percent_rounded, l.feesTitle, '/fees'),
        tile(Icons.gavel_rounded, l.legalPages, '/legal/terms'),
        const Divider(),
        ListTile(
          leading: const Icon(Icons.logout_rounded),
          title: Text(l.logout),
          onTap: () async {
            await ref.read(sessionProvider.notifier).logout();
            if (context.mounted) context.go('/home');
          },
        ),
        ListTile(
          leading: Icon(Icons.no_accounts_outlined, color: context.colors.error),
          title: Text(l.closeAccount, style: TextStyle(color: context.colors.error)),
          onTap: () => context.push('/account/close'),
        ),
        const SizedBox(height: NsSpace.s4),
        Center(child: Text(l.version(Site.appVersion), style: context.text.bodySmall)),
        LegalFooter(fiuRegNo: env.fiuRegNo),
      ]),
    );
  }
}

// ------------------------------------------------------------------ security

class SecurityScreen extends ConsumerWidget {
  const SecurityScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final bio = ref.watch(biometricEnabledProvider);
    return Scaffold(
      appBar: AppBar(title: Text(l.security)),
      body: ListView(padding: const EdgeInsets.symmetric(vertical: NsSpace.s2), children: [
        ListTile(leading: Icon(Icons.phonelink_lock_rounded, color: context.ns.up), title: Text(l.twoFaOn)),
        SwitchListTile(
          secondary: const Icon(Icons.fingerprint_rounded),
          title: Text(l.biometricToggle),
          subtitle: Text(l.biometricToggleSub),
          value: bio,
          onChanged: (v) async {
            final sec = ref.read(deviceSecurityProvider);
            if (v) {
              if (!await sec.canUseBiometrics()) {
                if (context.mounted) toast(context, l.biometricUnavailable, error: true);
                return;
              }
              if (!context.mounted || !await sec.authenticate(l.unlockReason)) return;
            }
            ref.read(biometricEnabledProvider.notifier).set(v);
          },
        ),
        ListTile(
          leading: const Icon(Icons.password_rounded),
          title: Text(l.changePassword),
          trailing: const Icon(Icons.chevron_right_rounded),
          onTap: () => showModalBottomSheet<void>(context: context, isScrollControlled: true, showDragHandle: true, builder: (_) => const _ChangePasswordSheet()),
        ),
        ListTile(
          leading: const Icon(Icons.devices_rounded),
          title: Text(l.sessions),
          trailing: const Icon(Icons.chevron_right_rounded),
          onTap: () => context.push('/account/sessions'),
        ),
        const Divider(),
        Padding(padding: const EdgeInsets.all(NsSpace.s4), child: Text(l.apiKeys, style: context.text.titleMedium)),
        Padding(padding: const EdgeInsets.symmetric(horizontal: NsSpace.s4), child: Notice(l.apiKeysWebOnly)),
        AsyncView(
          value: ref.watch(apiKeysProvider),
          onRetry: () => ref.invalidate(apiKeysProvider),
          isEmpty: (x) => x.isEmpty,
          empty: EmptyState(title: l.noApiKeys),
          data: (keys) => Column(children: [
            for (final k in keys)
              ListTile(
                leading: const Icon(Icons.key_rounded),
                title: Text(k.label),
                subtitle: Text('${k.keyPrefix}… · ${k.permissions.map((p) => p.value).join(', ')}\n${k.lastUsedAt == null ? Fmt.date(k.createdAt) : l.lastUsed(Fmt.dateTime(k.lastUsedAt))}'),
                isThreeLine: true,
              ),
          ]),
        ),
        const Divider(),
        Padding(padding: const EdgeInsets.all(NsSpace.s4), child: Text(l.securityActivity, style: context.text.titleMedium)),
        AsyncView(
          value: ref.watch(securityEventsProvider),
          onRetry: () => ref.invalidate(securityEventsProvider),
          isEmpty: (x) => x.isEmpty,
          data: (events) => Column(children: [
            for (final e in events)
              ListTile(
                leading: Icon(e.type == SecurityEventType.newDevice ? Icons.phone_android_rounded : Icons.history_toggle_off_rounded),
                title: Text(e.description),
                subtitle: Text('${Fmt.dateTime(e.ts)} · ${e.location} · ${e.ip}'),
              ),
          ]),
        ),
      ]),
    );
  }
}

class _ChangePasswordSheet extends ConsumerStatefulWidget {
  const _ChangePasswordSheet();
  @override
  ConsumerState<_ChangePasswordSheet> createState() => _ChangePasswordSheetState();
}

class _ChangePasswordSheetState extends ConsumerState<_ChangePasswordSheet> {
  final _cur = TextEditingController();
  final _new = TextEditingController();
  final _totp = TextEditingController();
  Map<String, String> _errors = {};
  bool _busy = false;

  @override
  void dispose() {
    _cur.dispose();
    _new.dispose();
    _totp.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final l = context.l10n;
    setState(() => _errors = {
          if (_cur.text.isEmpty) 'currentPassword': l.errPasswordEmpty,
          if (!Validators.password(_new.text)) 'newPassword': l.errPassword,
          if (!Validators.code6(_totp.text)) 'totp': l.errCode,
        });
    if (_errors.isNotEmpty) return;
    setState(() => _busy = true);
    try {
      await ref.read(apiProvider).postAccountPassword(body: ChangePasswordRequest(currentPassword: _cur.text, newPassword: _new.text, totp: _totp.text.trim()));
      if (!mounted) return;
      Navigator.pop(context);
      toast(context, l.passwordChanged);
    } on DioException catch (e) {
      final err = ApiException.from(e);
      setState(() => _errors = err.fieldErrors.isEmpty ? {'currentPassword': err.message} : err.fieldErrors);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Padding(
      padding: EdgeInsets.fromLTRB(NsSpace.s4, 0, NsSpace.s4, MediaQuery.viewInsetsOf(context).bottom + NsSpace.s4),
      child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Text(l.changePassword, style: context.text.titleLarge),
        const SizedBox(height: NsSpace.s3),
        TextField(controller: _cur, obscureText: true, autofillHints: const [AutofillHints.password], decoration: InputDecoration(labelText: l.currentPassword, errorText: _errors['currentPassword'])),
        const SizedBox(height: NsSpace.s3),
        TextField(controller: _new, obscureText: true, autofillHints: const [AutofillHints.newPassword], decoration: InputDecoration(labelText: l.newPassword, helperText: l.passwordRules, helperMaxLines: 2, errorText: _errors['newPassword'], errorMaxLines: 2)),
        const SizedBox(height: NsSpace.s3),
        CodeField(controller: _totp, label: l.totpTitle, errorText: _errors['totp']),
        const SizedBox(height: NsSpace.s4),
        BusyButton(label: l.save, busy: _busy, onPressed: _submit),
      ]),
    );
  }
}

// ------------------------------------------------------------------ sessions

class SessionsScreen extends ConsumerWidget {
  const SessionsScreen({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    return Scaffold(
      appBar: AppBar(title: Text(l.sessions)),
      body: AsyncView(
        value: ref.watch(sessionsProvider),
        onRetry: () => ref.invalidate(sessionsProvider),
        data: (list) => ListView(children: [
          for (final s in list)
            ListTile(
              leading: Icon(s.device.toLowerCase().contains('iphone') || s.device.toLowerCase().contains('android') ? Icons.phone_android_rounded : Icons.computer_rounded),
              title: Text('${s.device} · ${s.browser}'),
              subtitle: Text('${s.location} · ${s.ip}\n${s.current ? l.thisDevice : Fmt.dateTime(s.lastActiveAt)}'),
              isThreeLine: true,
              trailing: s.current
                  ? StatusChip(l.thisDevice, color: context.ns.up)
                  : IconButton(
                      tooltip: l.logOutSession,
                      icon: const Icon(Icons.logout_rounded),
                      onPressed: () async {
                        await guard(context, () => ref.read(apiProvider).deleteAccountSessionsById(s.id));
                        ref.invalidate(sessionsProvider);
                        if (context.mounted) toast(context, l.sessionRemoved);
                      },
                    ),
            ),
        ]),
      ),
    );
  }
}

// ------------------------------------------------------------------ bank & UPI

class BankUpiScreen extends ConsumerStatefulWidget {
  const BankUpiScreen({super.key});
  @override
  ConsumerState<BankUpiScreen> createState() => _BankUpiScreenState();
}

class _BankUpiScreenState extends ConsumerState<BankUpiScreen> {
  final _vpa = TextEditingController();
  String? _error;
  bool _busy = false;

  @override
  void dispose() {
    _vpa.dispose();
    super.dispose();
  }

  Future<void> _add() async {
    final l = context.l10n;
    if (!Validators.upiRe.hasMatch(_vpa.text.trim())) {
      setState(() => _error = l.errUpi);
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref.read(apiProvider).postAccountUpiIds(body: AddUpiRequest(vpa: _vpa.text.trim().toLowerCase()));
      _vpa.clear();
      ref.invalidate(upiIdsProvider);
      if (mounted) toast(context, l.upiAdded);
    } on DioException catch (e) {
      final err = ApiException.from(e);
      setState(() => _error = err.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Scaffold(
      appBar: AppBar(title: Text(l.paymentMethods)),
      body: ListView(padding: const EdgeInsets.all(NsSpace.s4), children: [
        SectionCard(
          title: l.bankAccounts,
          child: AsyncView(
            value: ref.watch(bankAccountsProvider),
            onRetry: () => ref.invalidate(bankAccountsProvider),
            isEmpty: (x) => x.isEmpty,
            empty: Notice(l.noVerifiedBank, action: TextButton(onPressed: () => context.push('/kyc'), child: Text(l.viewKyc))),
            data: (banks) => Column(children: [
              for (final b in banks)
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading: const Icon(Icons.account_balance_outlined),
                  title: Text('${b.bankName} ${Fmt.account(b.accountLast4)}'),
                  subtitle: Text('${b.holderName} · ${b.ifsc}'),
                  trailing: b.verified ? Icon(Icons.verified_rounded, color: context.ns.up) : null,
                ),
              Text(l.bankChangeNote, style: context.text.bodySmall),
            ]),
          ),
        ),
        const SizedBox(height: NsSpace.s4),
        SectionCard(
          title: l.upiIds,
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            AsyncView(
              value: ref.watch(upiIdsProvider),
              onRetry: () => ref.invalidate(upiIdsProvider),
              data: (list) => Column(children: [
                for (final u in list)
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: const Icon(Icons.qr_code_rounded),
                    title: Text(u.vpaMasked),
                    subtitle: Text(u.holderName),
                    trailing: u.verified ? Icon(Icons.verified_rounded, color: context.ns.up) : null,
                  ),
              ]),
            ),
            const SizedBox(height: NsSpace.s2),
            Text(l.addUpiTitle, style: context.text.titleSmall),
            Text(l.upiRule, style: context.text.bodySmall),
            const SizedBox(height: NsSpace.s2),
            TextField(
              controller: _vpa,
              autocorrect: false,
              keyboardType: TextInputType.emailAddress,
              decoration: InputDecoration(labelText: l.upiId, hintText: 'name@bank', errorText: _error, errorMaxLines: 3),
            ),
            const SizedBox(height: NsSpace.s3),
            BusyButton(label: l.addUpi, busy: _busy, onPressed: _add),
          ]),
        ),
      ]),
    );
  }
}

// ------------------------------------------------------------------ notification settings

class NotificationSettingsScreen extends ConsumerStatefulWidget {
  const NotificationSettingsScreen({super.key});
  @override
  ConsumerState<NotificationSettingsScreen> createState() => _NotificationSettingsScreenState();
}

class _NotificationSettingsScreenState extends ConsumerState<NotificationSettingsScreen> {
  NotificationSettings? _s;

  Future<void> _save(NotificationSettings s) async {
    final prev = _s;
    setState(() => _s = s);
    final r = await guard(context, () => ref.read(apiProvider).putAccountNotifications(body: s));
    if (!mounted) return;
    if (r == null) {
      setState(() => _s = prev);
    } else {
      toast(context, context.l10n.settingsSaved);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Scaffold(
      appBar: AppBar(title: Text(l.notificationSettings)),
      body: AsyncView(
        value: ref.watch(notificationSettingsProvider),
        onRetry: () => ref.invalidate(notificationSettingsProvider),
        data: (loaded) {
          final s = _s ?? loaded;
          Widget row(String title, List<(String, bool, ValueChanged<bool>?)> toggles) => Padding(
                padding: const EdgeInsets.symmetric(horizontal: NsSpace.s4, vertical: NsSpace.s2),
                child: Row(children: [
                  Expanded(child: Text(title, style: context.text.titleSmall)),
                  for (final (label, value, onChanged) in toggles)
                    Column(children: [
                      Text(label, style: context.text.labelSmall),
                      Switch(value: value, onChanged: onChanged),
                    ]),
                ]),
              );
          return ListView(children: [
            Padding(padding: const EdgeInsets.all(NsSpace.s4), child: Notice(l.securityAlwaysOn)),
            row(l.nsLoginAlerts, [
              (l.email, true, null),
              (l.sms, s.loginAlerts.sms, (v) => _save(s.copyWithLogin(sms: v))),
            ]),
            row(l.nsNewDevice, [
              (l.email, true, null),
              (l.sms, s.newDeviceAlerts.sms, (v) => _save(s.copyWithNewDevice(sms: v))),
            ]),
            row(l.nsDepositWithdrawal, [
              (l.email, s.depositWithdrawal.email, (v) => _save(s.copyWithDeposit(email: v))),
              (l.sms, s.depositWithdrawal.sms, (v) => _save(s.copyWithDeposit(sms: v))),
            ]),
            row(l.nsOrderFills, [
              (l.email, s.orderFills.email, (v) => _save(s.copyWithFills(email: v))),
              (l.push, s.orderFills.push, (v) => _save(s.copyWithFills(push: v))),
            ]),
            row(l.nsProduct, [(l.email, s.productUpdates.email, (v) => _save(s.copyWithProduct(email: v)))]),
          ]);
        },
      ),
    );
  }
}

extension on NotificationSettings {
  NotificationSettings _with({
    NotificationSettingsLoginAlerts? login,
    NotificationSettingsNewDeviceAlerts? device,
    NotificationSettingsDepositWithdrawal? deposit,
    NotificationSettingsOrderFills? fills,
    NotificationSettingsProductUpdates? product,
  }) =>
      NotificationSettings(
        loginAlerts: login ?? loginAlerts,
        newDeviceAlerts: device ?? newDeviceAlerts,
        depositWithdrawal: deposit ?? depositWithdrawal,
        orderFills: fills ?? orderFills,
        productUpdates: product ?? productUpdates,
      );
  NotificationSettings copyWithLogin({required bool sms}) => _with(login: NotificationSettingsLoginAlerts(email: true, sms: sms));
  NotificationSettings copyWithNewDevice({required bool sms}) => _with(device: NotificationSettingsNewDeviceAlerts(email: true, sms: sms));
  NotificationSettings copyWithDeposit({bool? email, bool? sms}) =>
      _with(deposit: NotificationSettingsDepositWithdrawal(email: email ?? depositWithdrawal.email, sms: sms ?? depositWithdrawal.sms));
  NotificationSettings copyWithFills({bool? email, bool? push}) => _with(fills: NotificationSettingsOrderFills(email: email ?? orderFills.email, push: push ?? orderFills.push));
  NotificationSettings copyWithProduct({required bool email}) => _with(product: NotificationSettingsProductUpdates(email: email));
}

// ------------------------------------------------------------------ closure

class ClosureScreen extends ConsumerStatefulWidget {
  const ClosureScreen({super.key});
  @override
  ConsumerState<ClosureScreen> createState() => _ClosureScreenState();
}

class _ClosureScreenState extends ConsumerState<ClosureScreen> {
  final _reason = TextEditingController();
  bool _confirm = false;

  @override
  void dispose() {
    _reason.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final balances = ref.watch(balancesProvider).value ?? const [];
    final hasBalance = balances.any((b) => (double.tryParse(b.inrValue) ?? 0) >= 1);
    return Scaffold(
      appBar: AppBar(title: Text(l.closeTitle)),
      body: ListView(padding: const EdgeInsets.all(NsSpace.s4), children: [
        Notice(l.closeBody, kind: NoticeKind.danger),
        if (hasBalance) ...[const SizedBox(height: NsSpace.s3), Notice(l.closeHasBalance, kind: NoticeKind.warning, action: TextButton(onPressed: () => context.go('/wallet'), child: Text(l.walletTitle)))],
        const SizedBox(height: NsSpace.s4),
        TextField(controller: _reason, maxLines: 3, decoration: InputDecoration(labelText: '${l.disputeReason} (${l.optional})')),
        CheckboxListTile(
          value: _confirm,
          contentPadding: EdgeInsets.zero,
          controlAffinity: ListTileControlAffinity.leading,
          onChanged: (v) => setState(() => _confirm = v ?? false),
          title: Text(l.closeConfirm),
        ),
        const SizedBox(height: NsSpace.s3),
        BusyButton(
          label: l.closeAccount,
          danger: true,
          onPressed: !_confirm || hasBalance
              ? null
              : () async {
                  final ok = await withReauth(
                    context,
                    'account_closure',
                    withPassword: true,
                    (token) async {
                      await ref.read(apiProvider).postAccountClosure(body: AccountClosureRequest(reason: _reason.text.trim().isEmpty ? 'not given' : _reason.text.trim(), reauthToken: token));
                      return true;
                    },
                  );
                  if (ok == true && context.mounted) {
                    toast(context, l.closeRequested);
                    await ref.read(sessionProvider.notifier).logout();
                  }
                },
        ),
      ]),
    );
  }
}
