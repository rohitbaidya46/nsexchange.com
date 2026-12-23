import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:qr_flutter/qr_flutter.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../api/api_error.dart';
import '../../api/generated/models.g.dart';
import '../../core/security/device_security.dart';
import '../../core/validators.dart';
import '../../state/providers.dart';
import '../../theme/app_theme.dart';
import '../../theme/tokens.g.dart';
import '../../ui/common.dart';
import '../../ui/settings_sheet.dart';
import 'social_sign_in.dart';

final socialSignInProvider = Provider<SocialSignIn>((ref) => SocialSignIn(ref.watch(envProvider), ref.watch(apiProvider)));

/// Moves a challenge forward: OTP / TOTP screens, or finishes the session.
Future<void> continueChallenge(BuildContext context, WidgetRef ref, AuthChallenge c) async {
  if (c.step == AuthStep.done) {
    await ref.read(sessionProvider.notifier).signedIn(c);
    if (c.newDevice ?? false) {
      if (context.mounted) toast(context, context.l10n.newDeviceNotice);
    }
    // The router redirect takes it from here (2FA setup, or back to where the user was).
    return;
  }
  if (context.mounted) await context.push('/auth/verify', extra: c);
}

class _AuthScaffold extends StatelessWidget {
  const _AuthScaffold({required this.title, required this.children});
  final String title;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(actions: const [SettingsButton()]),
        body: SafeArea(
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 480),
              child: ListView(padding: const EdgeInsets.all(NsSpace.s4), children: [
                const Center(child: BrandMark(size: 48)),
                const SizedBox(height: NsSpace.s4),
                Semantics(header: true, child: Text(title, style: context.text.headlineSmall, textAlign: TextAlign.center)),
                const SizedBox(height: NsSpace.s6),
                ...children,
              ]),
            ),
          ),
        ),
      );
}

class _DemoHint extends ConsumerWidget {
  const _DemoHint();
  @override
  Widget build(BuildContext context, WidgetRef ref) => ref.watch(envProvider).useMocks
      ? Padding(padding: const EdgeInsets.only(bottom: NsSpace.s4), child: Notice(context.l10n.demoHint))
      : const SizedBox.shrink();
}

class _PasswordField extends StatefulWidget {
  const _PasswordField({required this.controller, required this.label, this.errorText, this.newPassword = false, this.onSubmitted});
  final TextEditingController controller;
  final String label;
  final String? errorText;
  final bool newPassword;
  final ValueChanged<String>? onSubmitted;

  @override
  State<_PasswordField> createState() => _PasswordFieldState();
}

class _PasswordFieldState extends State<_PasswordField> {
  bool _show = false;
  @override
  Widget build(BuildContext context) => TextField(
        controller: widget.controller,
        obscureText: !_show,
        autocorrect: false,
        enableSuggestions: false,
        autofillHints: [widget.newPassword ? AutofillHints.newPassword : AutofillHints.password],
        onSubmitted: widget.onSubmitted,
        decoration: InputDecoration(
          labelText: widget.label,
          errorText: widget.errorText,
          helperText: widget.newPassword ? context.l10n.passwordRules : null,
          helperMaxLines: 2,
          suffixIcon: IconButton(
            tooltip: _show ? context.l10n.hidePassword : context.l10n.showPassword,
            icon: Icon(_show ? Icons.visibility_off_outlined : Icons.visibility_outlined),
            onPressed: () => setState(() => _show = !_show),
          ),
        ),
      );
}

class _SocialButtons extends ConsumerStatefulWidget {
  const _SocialButtons();
  @override
  ConsumerState<_SocialButtons> createState() => _SocialButtonsState();
}

class _SocialButtonsState extends ConsumerState<_SocialButtons> {
  String? _busy;

  Future<void> _go(String provider) async {
    final social = ref.read(socialSignInProvider);
    setState(() => _busy = provider);
    try {
      final c = provider == 'google' ? await social.google() : await social.apple();
      if (mounted) await continueChallenge(context, ref, c);
    } on SignInCancelled {
      // closed the sheet
    } catch (e) {
      if (mounted) showError(context, e);
    } finally {
      if (mounted) setState(() => _busy = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final social = ref.watch(socialSignInProvider);
    if (!social.googleAvailable && !social.appleAvailable) return const SizedBox.shrink();
    return Column(children: [
      Row(children: [
        const Expanded(child: Divider()),
        Padding(padding: const EdgeInsets.symmetric(horizontal: NsSpace.s3), child: Text(l.orContinueWith)),
        const Expanded(child: Divider()),
      ]),
      const SizedBox(height: NsSpace.s3),
      if (social.googleAvailable)
        SizedBox(
          width: double.infinity,
          child: OutlinedButton.icon(
            onPressed: _busy == null ? () => _go('google') : null,
            icon: _busy == 'google' ? const SizedBox.square(dimension: 18, child: CircularProgressIndicator(strokeWidth: 2)) : const Icon(Icons.g_mobiledata_rounded, size: 28),
            label: Text(l.continueGoogle),
          ),
        ),
      if (social.appleAvailable) ...[
        const SizedBox(height: NsSpace.s2),
        SizedBox(
          width: double.infinity,
          child: OutlinedButton.icon(
            onPressed: _busy == null ? () => _go('apple') : null,
            icon: _busy == 'apple' ? const SizedBox.square(dimension: 18, child: CircularProgressIndicator(strokeWidth: 2)) : const Icon(Icons.apple_rounded),
            label: Text(l.continueApple),
          ),
        ),
      ],
    ]);
  }
}

// ------------------------------------------------------------------ login

class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});
  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _id = TextEditingController();
  final _pw = TextEditingController();
  Map<String, String> _errors = {};
  String? _formError;
  bool _busy = false;

  @override
  void dispose() {
    _id.dispose();
    _pw.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final l = context.l10n;
    final id = Validators.identifier(_id.text);
    setState(() {
      _errors = {if (id == null) 'identifier': l.errIdentifier, if (_pw.text.isEmpty) 'password': l.errPasswordEmpty};
      _formError = null;
    });
    if (_errors.isNotEmpty) return;
    setState(() => _busy = true);
    try {
      final c = await ref.read(apiProvider).postAuthLogin(body: LoginRequest(identifier: id!, password: _pw.text));
      TextInput.finishAutofillContext();
      if (mounted) await continueChallenge(context, ref, c);
    } on DioException catch (e) {
      final err = ApiException.from(e);
      setState(() {
        _errors = err.fieldErrors;
        _formError = err.fieldErrors.isEmpty ? err.message : null;
      });
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return _AuthScaffold(title: l.loginTitle, children: [
      const _DemoHint(),
      AutofillGroup(
        child: Column(children: [
          TextField(
            controller: _id,
            keyboardType: TextInputType.emailAddress,
            autocorrect: false,
            autofillHints: const [AutofillHints.username, AutofillHints.email],
            textInputAction: TextInputAction.next,
            decoration: InputDecoration(labelText: l.emailOrMobile, errorText: _errors['identifier']),
          ),
          const SizedBox(height: NsSpace.s3),
          _PasswordField(controller: _pw, label: l.password, errorText: _errors['password'], onSubmitted: (_) => _submit()),
        ]),
      ),
      Align(
        alignment: Alignment.centerRight,
        child: TextButton(
          onPressed: () => showDialog<void>(
            context: context,
            builder: (c) => AlertDialog(
              title: Text(l.forgotPassword),
              content: Text(l.forgotPasswordBody),
              actions: [TextButton(onPressed: () => Navigator.pop(c), child: Text(l.close))],
            ),
          ),
          child: Text(l.forgotPassword),
        ),
      ),
      if (_formError != null) ...[Notice(_formError!, kind: NoticeKind.danger), const SizedBox(height: NsSpace.s3)],
      BusyButton(label: l.login, busy: _busy, onPressed: _submit),
      const SizedBox(height: NsSpace.s4),
      const _SocialButtons(),
      const SizedBox(height: NsSpace.s4),
      TextButton(onPressed: () => context.pushReplacement('/signup'), child: Text(l.noAccount)),
    ]);
  }
}

// ------------------------------------------------------------------ sign-up

class SignupScreen extends ConsumerStatefulWidget {
  const SignupScreen({super.key});
  @override
  ConsumerState<SignupScreen> createState() => _SignupScreenState();
}

class _SignupScreenState extends ConsumerState<SignupScreen> {
  final _id = TextEditingController();
  final _pw = TextEditingController();
  final _pw2 = TextEditingController();
  bool _terms = false, _risk = false, _busy = false;
  Map<String, String> _errors = {};
  String? _formError;

  @override
  void dispose() {
    _id.dispose();
    _pw.dispose();
    _pw2.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final l = context.l10n;
    final id = Validators.identifier(_id.text);
    setState(() {
      _errors = {
        if (id == null) 'identifier': l.errIdentifier,
        if (!Validators.password(_pw.text)) 'password': l.errPassword,
        if (_pw.text != _pw2.text) 'confirm': l.errPasswordMatch,
        if (!_terms) 'acceptTerms': l.errAccept,
        if (!_risk) 'acceptRisk': l.errAccept,
      };
      _formError = null;
    });
    if (_errors.isNotEmpty) return;
    setState(() => _busy = true);
    try {
      final c = await ref.read(apiProvider).postAuthSignup(body: SignupRequest(identifier: id!, password: _pw.text, acceptTerms: true, acceptRisk: true));
      TextInput.finishAutofillContext();
      if (mounted) await continueChallenge(context, ref, c);
    } on DioException catch (e) {
      final err = ApiException.from(e);
      setState(() {
        _errors = err.fieldErrors;
        _formError = err.fieldErrors.isEmpty ? err.message : null;
      });
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Widget _check(bool value, ValueChanged<bool> onChanged, String label, String? error, String slug) => CheckboxListTile(
        value: value,
        contentPadding: EdgeInsets.zero,
        controlAffinity: ListTileControlAffinity.leading,
        onChanged: (v) => onChanged(v ?? false),
        title: Text(label, style: context.text.bodySmall),
        subtitle: error == null ? null : Text(error, style: TextStyle(color: context.colors.error)),
        secondary: IconButton(tooltip: context.l10n.learnMore, icon: const Icon(Icons.open_in_new_rounded, size: 18), onPressed: () => context.push('/legal/$slug')),
      );

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return _AuthScaffold(title: l.signupTitle, children: [
      AutofillGroup(
        child: Column(children: [
          TextField(
            controller: _id,
            keyboardType: TextInputType.emailAddress,
            autocorrect: false,
            autofillHints: const [AutofillHints.email],
            textInputAction: TextInputAction.next,
            decoration: InputDecoration(labelText: l.emailOrMobile, errorText: _errors['identifier']),
          ),
          const SizedBox(height: NsSpace.s3),
          _PasswordField(controller: _pw, label: l.password, errorText: _errors['password'], newPassword: true),
          const SizedBox(height: NsSpace.s3),
          _PasswordField(controller: _pw2, label: l.confirmPassword, errorText: _errors['confirm']),
        ]),
      ),
      const SizedBox(height: NsSpace.s2),
      _check(_terms, (v) => setState(() => _terms = v), l.acceptTerms, _errors['acceptTerms'], 'terms'),
      _check(_risk, (v) => setState(() => _risk = v), l.acceptRisk, _errors['acceptRisk'], 'risk-disclosure'),
      const SizedBox(height: NsSpace.s2),
      const RiskBanner(compact: true),
      const SizedBox(height: NsSpace.s4),
      if (_formError != null) ...[Notice(_formError!, kind: NoticeKind.danger), const SizedBox(height: NsSpace.s3)],
      BusyButton(label: l.signup, busy: _busy, onPressed: _submit),
      const SizedBox(height: NsSpace.s4),
      const _SocialButtons(),
      const SizedBox(height: NsSpace.s4),
      TextButton(onPressed: () => context.pushReplacement('/login'), child: Text(l.haveAccount)),
    ]);
  }
}

// ------------------------------------------------------------------ beta login

class BetaLoginScreen extends ConsumerStatefulWidget {
  const BetaLoginScreen({super.key});
  @override
  ConsumerState<BetaLoginScreen> createState() => _BetaLoginScreenState();
}

class _BetaLoginScreenState extends ConsumerState<BetaLoginScreen> {
  final _email = TextEditingController();
  final _code = TextEditingController();
  Map<String, String> _errors = {};
  String? _formError;
  bool _busy = false;

  @override
  void dispose() {
    _email.dispose();
    _code.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final l = context.l10n;
    setState(() {
      _errors = {if (!Validators.email(_email.text)) 'email': l.errEmail, if (_code.text.trim().isEmpty) 'inviteCode': l.required};
      _formError = null;
    });
    if (_errors.isNotEmpty) return;
    setState(() => _busy = true);
    try {
      final c = await ref.read(apiProvider).postAuthBeta(body: BetaLoginRequest(email: _email.text.trim().toLowerCase(), inviteCode: _code.text.trim().toUpperCase()));
      if (mounted) await continueChallenge(context, ref, c);
    } on DioException catch (e) {
      final err = ApiException.from(e);
      setState(() {
        _errors = err.fieldErrors;
        _formError = err.fieldErrors.isEmpty ? err.message : null;
      });
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return _AuthScaffold(title: l.betaLoginTitle, children: [
      Text(l.betaLoginSub, textAlign: TextAlign.center),
      const SizedBox(height: NsSpace.s4),
      if (ref.watch(envProvider).useMocks) ...[const Notice('Demo invite code: BETA-2027'), const SizedBox(height: NsSpace.s4)],
      TextField(
        controller: _email,
        keyboardType: TextInputType.emailAddress,
        autofillHints: const [AutofillHints.email],
        decoration: InputDecoration(labelText: l.fieldEmail, errorText: _errors['email']),
      ),
      const SizedBox(height: NsSpace.s3),
      TextField(
        controller: _code,
        textCapitalization: TextCapitalization.characters,
        autocorrect: false,
        decoration: InputDecoration(labelText: l.inviteCode, errorText: _errors['inviteCode']),
        onSubmitted: (_) => _submit(),
      ),
      const SizedBox(height: NsSpace.s4),
      if (_formError != null) ...[Notice(_formError!, kind: NoticeKind.danger), const SizedBox(height: NsSpace.s3)],
      BusyButton(label: l.continueLabel, busy: _busy, onPressed: _submit),
    ]);
  }
}

// ------------------------------------------------------------------ OTP / TOTP

/// One screen for both steps: the email/SMS code, then the authenticator code.
class ChallengeScreen extends ConsumerStatefulWidget {
  const ChallengeScreen({super.key, required this.challenge});
  final AuthChallenge challenge;
  @override
  ConsumerState<ChallengeScreen> createState() => _ChallengeScreenState();
}

class _ChallengeScreenState extends ConsumerState<ChallengeScreen> {
  late AuthChallenge _c = widget.challenge;
  final _code = TextEditingController();
  String? _error;
  bool _busy = false;
  int _resendIn = 30;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _startTimer();
  }

  void _startTimer() {
    _resendIn = 30;
    _timer?.cancel();
    _timer = Timer.periodic(const Duration(seconds: 1), (t) {
      if (!mounted) return;
      setState(() => _resendIn = _resendIn > 0 ? _resendIn - 1 : 0);
      if (_resendIn == 0) t.cancel();
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    _code.dispose();
    super.dispose();
  }

  Future<void> _verify() async {
    final l = context.l10n;
    if (!Validators.code6(_code.text)) {
      setState(() => _error = l.errCode);
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final api = ref.read(apiProvider);
      final id = _c.challengeId!;
      final next = _c.step == AuthStep.otp
          ? await api.postAuthOtpVerify(body: VerifyOtpRequest(challengeId: id, code: _code.text.trim()))
          : await api.postAuthTotpVerify(body: VerifyTotpRequest(challengeId: id, code: _code.text.trim()));
      if (!mounted) return;
      if (next.step == AuthStep.done) {
        await continueChallenge(context, ref, next);
        return;
      }
      setState(() {
        _c = next;
        _code.clear();
      });
    } on DioException catch (e) {
      final err = ApiException.from(e);
      setState(() => _error = err.message);
      if (err.status == 410 && mounted) popOr(context, '/login');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _resend() async {
    await guard(context, () => ref.read(apiProvider).postAuthOtpResend(body: ResendOtpRequest(challengeId: _c.challengeId!)));
    if (!mounted) return;
    toast(context, context.l10n.codeResent);
    setState(_startTimer);
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final otp = _c.step == AuthStep.otp;
    return _AuthScaffold(title: otp ? l.otpTitle : l.totpTitle, children: [
      Text(otp ? l.otpSentTo(_c.otpSentTo ?? '') : l.totpSub, textAlign: TextAlign.center),
      const SizedBox(height: NsSpace.s4),
      CodeField(
        key: ValueKey(_c.step),
        controller: _code,
        label: otp ? l.otpCode : l.totpTitle,
        errorText: _error,
        autofocus: true,
        sms: otp,
        onCompleted: (_) => _verify(),
      ),
      const SizedBox(height: NsSpace.s4),
      BusyButton(label: l.continueLabel, busy: _busy, onPressed: _verify),
      if (otp) ...[
        const SizedBox(height: NsSpace.s2),
        TextButton(onPressed: _resendIn == 0 ? _resend : null, child: Text(_resendIn == 0 ? l.resendCode : l.resendIn('$_resendIn'))),
      ],
    ]);
  }
}

// ------------------------------------------------------------------ mandatory 2FA setup

class TwoFaSetupScreen extends ConsumerStatefulWidget {
  const TwoFaSetupScreen({super.key});
  @override
  ConsumerState<TwoFaSetupScreen> createState() => _TwoFaSetupScreenState();
}

class _TwoFaSetupScreenState extends ConsumerState<TwoFaSetupScreen> {
  late final Future<TotpSetup> _setup = ref.read(apiProvider).postAuth2faSetup();
  final _code = TextEditingController();
  String? _error;
  bool _busy = false;
  List<String>? _backupCodes;
  bool _saved = false;

  @override
  void dispose() {
    _code.dispose();
    super.dispose();
  }

  Future<void> _enable() async {
    if (!Validators.code6(_code.text)) {
      setState(() => _error = context.l10n.errCode);
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final r = await ref.read(apiProvider).postAuth2faEnable(body: TotpEnableRequest(code: _code.text.trim()));
      setState(() => _backupCodes = r.backupCodes);
    } on DioException catch (e) {
      setState(() => _error = ApiException.from(e).message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final security = ref.watch(deviceSecurityProvider);
    return SecureScreen(
      security: security,
      child: PopScope(
        canPop: false,
        child: Scaffold(
          appBar: AppBar(
            automaticallyImplyLeading: false,
            title: Text(l.twoFaSetupTitle),
            actions: [TextButton(onPressed: () => ref.read(sessionProvider.notifier).logout(), child: Text(l.logout))],
          ),
          body: SafeArea(
            child: _backupCodes != null ? _codes(context) : FutureBuilder<TotpSetup>(
              future: _setup,
              builder: (context, snap) {
                if (snap.hasError) return ErrorState(error: snap.error!);
                if (!snap.hasData) return const LoadingState();
                final s = snap.data!;
                return ListView(padding: const EdgeInsets.all(NsSpace.s4), children: [
                  Text(l.twoFaSetupSub),
                  const SizedBox(height: NsSpace.s4),
                  Center(
                    child: Container(
                      color: Colors.white,
                      padding: const EdgeInsets.all(NsSpace.s3),
                      child: Semantics(label: 'QR code for your authenticator app', child: QrImageView(data: s.otpauthUrl, size: 200)),
                    ),
                  ),
                  const SizedBox(height: NsSpace.s3),
                  OutlinedButton.icon(
                    icon: const Icon(Icons.open_in_new_rounded),
                    label: Text(l.twoFaOpenApp),
                    onPressed: () => launchUrl(Uri.parse(s.otpauthUrl), mode: LaunchMode.externalApplication).catchError((_) => false),
                  ),
                  const SizedBox(height: NsSpace.s3),
                  Text(l.twoFaManualKey, style: context.text.bodySmall),
                  Row(children: [
                    Expanded(child: SelectableText(s.secret, style: context.text.titleMedium?.copyWith(fontFamily: 'monospace', letterSpacing: 2))),
                    CopyButton(value: s.secret),
                  ]),
                  const SizedBox(height: NsSpace.s4),
                  Text(l.twoFaEnterCode),
                  const SizedBox(height: NsSpace.s2),
                  CodeField(controller: _code, label: l.totpTitle, errorText: _error, onCompleted: (_) => _enable()),
                  const SizedBox(height: NsSpace.s4),
                  BusyButton(label: l.twoFaEnable, busy: _busy, onPressed: _enable),
                ]);
              },
            ),
          ),
        ),
      ),
    );
  }

  Widget _codes(BuildContext context) {
    final l = context.l10n;
    return ListView(padding: const EdgeInsets.all(NsSpace.s4), children: [
      Text(l.backupCodesTitle, style: context.text.titleLarge),
      const SizedBox(height: NsSpace.s2),
      Notice(l.backupCodesSub, kind: NoticeKind.warning),
      const SizedBox(height: NsSpace.s4),
      Card(
        child: Padding(
          padding: const EdgeInsets.all(NsSpace.s4),
          child: Wrap(spacing: NsSpace.s6, runSpacing: NsSpace.s2, children: [
            for (final c in _backupCodes!) SelectableText(c, style: context.text.titleMedium?.copyWith(fontFamily: 'monospace')),
          ]),
        ),
      ),
      Align(alignment: Alignment.centerRight, child: CopyButton(value: _backupCodes!.join('\n'))),
      CheckboxListTile(
        value: _saved,
        contentPadding: EdgeInsets.zero,
        controlAffinity: ListTileControlAffinity.leading,
        onChanged: (v) => setState(() => _saved = v ?? false),
        title: Text(l.backupCodesSaved),
      ),
      const SizedBox(height: NsSpace.s3),
      BusyButton(
        label: l.continueLabel,
        onPressed: _saved ? () => ref.read(sessionProvider.notifier).refresh() : null,
      ),
    ]);
  }
}
