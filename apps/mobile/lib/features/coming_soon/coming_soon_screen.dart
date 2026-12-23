import 'package:clock/clock.dart' as clk;
import 'package:dio/dio.dart';
import 'package:flutter/services.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../api/api_error.dart';
import '../../api/generated/models.g.dart';
import '../../core/format.dart';
import '../../core/validators.dart';
import '../../state/providers.dart';
import '../../theme/app_theme.dart';
import '../../theme/tokens.g.dart';
import '../../ui/common.dart';
import '../../ui/settings_sheet.dart';

/// Pre-launch screen: IST countdown to launch, waitlist form, beta login link.
/// When the countdown reaches zero, comingSoonProvider flips and the router moves to the app.
class ComingSoonScreen extends ConsumerWidget {
  const ComingSoonScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final env = ref.watch(envProvider);
    final launchAt = ref.watch(remoteProvider).value?.launchAt ?? env.launchAt;
    return Scaffold(
      appBar: AppBar(
        title: const Row(mainAxisSize: MainAxisSize.min, children: [BrandMark(size: 28), SizedBox(width: 10), Text('NS Exchange')]),
        actions: const [SettingsButton()],
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(NsSpace.s4),
          children: [
            const SizedBox(height: NsSpace.s4),
            Semantics(header: true, child: Text(l.comingSoonTitle, style: context.text.headlineMedium, textAlign: TextAlign.center)),
            const SizedBox(height: NsSpace.s2),
            Text(l.comingSoonSub, style: context.text.bodyLarge?.copyWith(color: context.ns.mutedForeground), textAlign: TextAlign.center),
            const SizedBox(height: NsSpace.s6),
            Countdown(target: launchAt),
            const SizedBox(height: NsSpace.s2),
            Text('${Fmt.dateTime(launchAt)} · ${l.launchTime}', style: context.text.bodySmall, textAlign: TextAlign.center),
            const SizedBox(height: NsSpace.s6),
            const WaitlistCard(),
            const SizedBox(height: NsSpace.s4),
            Center(child: TextButton(onPressed: () => context.push('/beta-login'), child: Text(l.betaLoginLink))),
            const SizedBox(height: NsSpace.s4),
            const RiskBanner(),
            const SizedBox(height: NsSpace.s2),
            Wrap(alignment: WrapAlignment.center, spacing: NsSpace.s2, children: [
              for (final slug in const ['terms', 'privacy', 'risk-disclosure'])
                TextButton(onPressed: () => context.push('/legal/$slug'), child: Text(legalTitle(context, slug))),
            ]),
            LegalFooter(fiuRegNo: env.fiuRegNo),
          ],
        ),
      ),
    );
  }
}

String legalTitle(BuildContext context, String slug) => switch (slug) {
      'terms' => context.lang == 'hi' ? 'उपयोग की शर्तें' : 'Terms of Use',
      'privacy' => context.l10n.privacyPolicy,
      'risk-disclosure' => context.lang == 'hi' ? 'जोखिम प्रकटीकरण' : 'Risk Disclosure',
      'aml-kyc' => context.lang == 'hi' ? 'AML/KYC नीति' : 'AML/KYC Policy',
      'p2p-terms' => context.lang == 'hi' ? 'P2P शर्तें' : 'P2P Terms',
      'grievance-redressal' => context.lang == 'hi' ? 'शिकायत निवारण' : 'Grievance Redressal',
      _ => slug,
    };

/// Days / hours / minutes / seconds until [target], ticking on the server-corrected clock.
class Countdown extends ConsumerWidget {
  const Countdown({super.key, required this.target});
  final DateTime target;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final now = ref.watch(clockProvider).value ?? clk.clock.now().toUtc();
    var left = target.difference(now);
    if (left.isNegative) left = Duration.zero;
    final d = left.inDays, h = left.inHours % 24, m = left.inMinutes % 60, s = left.inSeconds % 60;
    String two(int n) => n.toString().padLeft(2, '0');
    Widget cell(String v, String label) => Expanded(
          child: Container(
            padding: const EdgeInsets.symmetric(vertical: NsSpace.s3),
            decoration: BoxDecoration(color: context.ns.card, borderRadius: BorderRadius.circular(NsRadius.lg), border: Border.all(color: context.ns.border)),
            child: Column(children: [
              Text(v, style: context.text.headlineMedium?.copyWith(fontWeight: FontWeight.w700, fontFeatures: const [FontFeature.tabularFigures()])),
              Text(label, style: context.text.labelSmall?.copyWith(color: context.ns.mutedForeground)),
            ]),
          ),
        );
    // One label for screen readers, announced once a minute rather than every second.
    return Semantics(
      label: l.countdownLabel('$d', '$h', '$m', '$s'),
      excludeSemantics: true,
      child: Row(children: [
        cell('$d', l.countdownDays),
        const SizedBox(width: NsSpace.s2),
        cell(two(h), l.countdownHours),
        const SizedBox(width: NsSpace.s2),
        cell(two(m), l.countdownMinutes),
        const SizedBox(width: NsSpace.s2),
        cell(two(s), l.countdownSeconds),
      ]),
    );
  }
}

class WaitlistCard extends ConsumerStatefulWidget {
  const WaitlistCard({super.key});

  @override
  ConsumerState<WaitlistCard> createState() => _WaitlistCardState();
}

class _WaitlistCardState extends ConsumerState<WaitlistCard> {
  static const _joinedKey = 'ns.waitlist_joined';
  final _name = TextEditingController();
  final _email = TextEditingController();
  final _mobile = TextEditingController();
  bool _consent = false;
  bool _busy = false;
  Map<String, String> _errors = {};
  String? _formError;
  WaitlistResponse? _done;
  String? _doneEmail;

  @override
  void dispose() {
    _name.dispose();
    _email.dispose();
    _mobile.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final l = context.l10n;
    final errors = <String, String>{
      if (!Validators.name(_name.text)) 'name': l.errName,
      if (!Validators.email(_email.text)) 'email': l.errEmail,
      if (_mobile.text.trim().isNotEmpty && !Validators.mobile(_mobile.text)) 'mobile': l.errMobile,
      if (!_consent) 'consent': l.errConsent,
    };
    setState(() {
      _errors = errors;
      _formError = null;
    });
    if (errors.isNotEmpty) {
      SemanticsService.sendAnnouncement(View.of(context), errors.values.first, Directionality.of(context));
      return;
    }
    setState(() => _busy = true);
    try {
      final mobile = _mobile.text.trim().isEmpty ? null : '+91${Validators.normaliseMobile(_mobile.text)}';
      final email = _email.text.trim().toLowerCase();
      final r = await ref.read(apiProvider).postWaitlist(body: WaitlistRequest(name: _name.text.trim(), email: email, mobile: mobile, consent: true));
      await ref.read(prefsProvider).setBool(_joinedKey, true);
      setState(() {
        _done = r;
        _doneEmail = email;
      });
    } on DioException catch (e) {
      final err = ApiException.from(e);
      setState(() {
        if (err.status == 409) {
          _errors = {'email': l.waitlistAlready};
        } else if (err.status == 429) {
          _formError = l.waitlistTooMany;
        } else {
          _errors = err.fieldErrors;
          _formError = err.fieldErrors.isEmpty ? err.message : null;
        }
      });
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    if (_done != null) {
      return SectionCard(
        child: Semantics(
          liveRegion: true,
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              Icon(Icons.check_circle_rounded, color: context.ns.up),
              const SizedBox(width: NsSpace.s2),
              Text(l.waitlistSuccessTitle, style: context.text.titleMedium),
            ]),
            const SizedBox(height: NsSpace.s2),
            Text(l.waitlistSuccessBody(Fmt.maskEmail(_doneEmail))),
            if (_done!.position != null) Text(l.waitlistPosition('${_done!.position}')),
            if (_done!.referralCode != null)
              Row(children: [
                Expanded(child: Text(l.waitlistReferral(_done!.referralCode!))),
                CopyButton(value: _done!.referralCode!),
              ]),
          ]),
        ),
      );
    }
    return SectionCard(
      title: l.waitlistTitle,
      child: AutofillGroup(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(l.waitlistSub, style: context.text.bodyMedium?.copyWith(color: context.ns.mutedForeground)),
          const SizedBox(height: NsSpace.s4),
          TextField(
            controller: _name,
            textCapitalization: TextCapitalization.words,
            autofillHints: const [AutofillHints.name],
            textInputAction: TextInputAction.next,
            decoration: InputDecoration(labelText: l.fieldName, errorText: _errors['name']),
          ),
          const SizedBox(height: NsSpace.s3),
          TextField(
            controller: _email,
            keyboardType: TextInputType.emailAddress,
            autofillHints: const [AutofillHints.email],
            textInputAction: TextInputAction.next,
            decoration: InputDecoration(labelText: l.fieldEmail, errorText: _errors['email']),
          ),
          const SizedBox(height: NsSpace.s3),
          TextField(
            controller: _mobile,
            keyboardType: TextInputType.phone,
            autofillHints: const [AutofillHints.telephoneNumberNational],
            inputFormatters: [FilteringTextInputFormatter.allow(RegExp(r'[\d +\-()]')), LengthLimitingTextInputFormatter(16)],
            decoration: InputDecoration(labelText: l.fieldMobileOptional, prefixText: '+91 ', errorText: _errors['mobile']),
          ),
          const SizedBox(height: NsSpace.s2),
          CheckboxListTile(
            value: _consent,
            contentPadding: EdgeInsets.zero,
            controlAffinity: ListTileControlAffinity.leading,
            onChanged: (v) => setState(() => _consent = v ?? false),
            title: Text(l.waitlistConsent, style: context.text.bodySmall),
            subtitle: _errors['consent'] == null ? null : Text(_errors['consent']!, style: TextStyle(color: context.colors.error)),
          ),
          Align(
            alignment: Alignment.centerLeft,
            child: TextButton(onPressed: () => context.push('/legal/privacy'), child: Text(l.privacyPolicy)),
          ),
          if (_formError != null) ...[
            Notice(_formError!, kind: NoticeKind.danger),
            const SizedBox(height: NsSpace.s3),
          ],
          BusyButton(label: l.joinWaitlist, busy: _busy, onPressed: _submit),
        ]),
      ),
    );
  }
}
