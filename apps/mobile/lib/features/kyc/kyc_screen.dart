import 'package:clock/clock.dart' as clk;
import 'package:dio/dio.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geolocator/geolocator.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../api/api_error.dart';
import '../../api/generated/models.g.dart';
import '../../core/format.dart';
import '../../core/security/device_security.dart';
import '../../core/validators.dart';
import '../../state/providers.dart';
import '../../theme/app_theme.dart';
import '../../theme/tokens.g.dart';
import '../../ui/common.dart';

final kycProvider = FutureProvider.autoDispose<KycState>((ref) {
  ref.watch(userProvider.select((u) => u?.id));
  return ref.watch(apiProvider).getKyc();
});

/// Steps of the KYC flow, in order. Each maps to a flag in [KycStateSteps].
enum KycStep { pan, secondId, selfie, location, profile, bank, review }

bool stepDone(KycStateSteps s, KycStep step) => switch (step) {
      KycStep.pan => s.pan,
      KycStep.secondId => s.secondId,
      KycStep.selfie => s.selfie,
      KycStep.location => s.location,
      KycStep.profile => s.profile,
      KycStep.bank => s.bank,
      KycStep.review => false,
    };

/// The first step that still needs doing (review once all are done).
KycStep firstOpenStep(KycStateSteps s) => KycStep.values.firstWhere((k) => !stepDone(s, k));

/// Whether a date of birth makes the user at least 18 on [today].
bool isAdult(DateTime dob, DateTime today) {
  final eighteen = DateTime(dob.year + 18, dob.month, dob.day);
  return !eighteen.isAfter(DateTime(today.year, today.month, today.day));
}

class KycScreen extends ConsumerWidget {
  const KycScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    return SecureScreen(
      security: ref.watch(deviceSecurityProvider),
      child: Scaffold(
        appBar: AppBar(title: Text(l.kycTitle)),
        body: SafeArea(
          child: AsyncView(
            value: ref.watch(kycProvider),
            onRetry: () => ref.invalidate(kycProvider),
            data: (k) => switch (k.status) {
              KycStatus.pending => _StatusView(kyc: k),
              KycStatus.approved => _StatusView(kyc: k),
              KycStatus.rejected => _StatusView(kyc: k),
              KycStatus.reKycDue => _StatusView(kyc: k),
              KycStatus.notStarted || KycStatus.inProgress => _KycFlow(kyc: k),
            },
          ),
        ),
      ),
    );
  }
}

// ------------------------------------------------------------------ status screens

class _StatusView extends ConsumerStatefulWidget {
  const _StatusView({required this.kyc});
  final KycState kyc;
  @override
  ConsumerState<_StatusView> createState() => _StatusViewState();
}

class _StatusViewState extends ConsumerState<_StatusView> {
  bool _restart = false;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final k = widget.kyc;
    if (_restart) return _KycFlow(kyc: k, restart: true);
    final env = ref.watch(envProvider);
    final (icon, color, title, body) = switch (k.status) {
      KycStatus.pending => (Icons.hourglass_top_rounded, context.ns.warning, l.kycPendingTitle, l.kycSubmittedAt(k.submittedAt == null ? '' : Fmt.dateTime(k.submittedAt))),
      KycStatus.approved => (Icons.verified_rounded, context.ns.up, l.kycApprovedTitle, l.kycApprovedBody),
      KycStatus.rejected => (Icons.error_outline_rounded, context.colors.error, l.kycRejectedTitle, k.rejectionReason ?? ''),
      _ => (Icons.update_rounded, context.ns.warning, l.reKycTitle, l.reKycBody(k.reKycDueAt == null ? '' : Fmt.date(k.reKycDueAt))),
    };
    return ListView(padding: const EdgeInsets.all(NsSpace.s6), children: [
      const SizedBox(height: NsSpace.s6),
      Icon(icon, size: 72, color: color),
      const SizedBox(height: NsSpace.s4),
      Semantics(header: true, liveRegion: true, child: Text(title, style: context.text.headlineSmall, textAlign: TextAlign.center)),
      const SizedBox(height: NsSpace.s2),
      Text(body, style: context.text.bodyLarge, textAlign: TextAlign.center),
      const SizedBox(height: NsSpace.s6),
      if (k.pan != null) KeyValueRow('PAN', Fmt.maskLast4('XXXXXX${k.pan!.last4}')),
      if (k.secondId != null) KeyValueRow(l.stepSecondId, _secondIdLabel(context, k.secondId!)),
      if (k.bank != null) KeyValueRow(l.stepBank, '${k.bank!.bankName} ${Fmt.account(k.bank!.accountLast4)}'),
      const SizedBox(height: NsSpace.s6),
      if (k.status == KycStatus.approved) FilledButton(onPressed: () => context.go('/wallet'), child: Text(l.depositInrNow)),
      if (k.status == KycStatus.rejected) FilledButton(onPressed: () => setState(() => _restart = true), child: Text(l.kycRetry)),
      if (k.status == KycStatus.reKycDue) FilledButton(onPressed: () => setState(() => _restart = true), child: Text(l.startReKyc)),
      if (k.status == KycStatus.pending) OutlinedButton(onPressed: () => context.go('/home'), child: Text(l.goHome)),
      if (env.useMocks && k.status == KycStatus.pending) ...[
        const SizedBox(height: NsSpace.s8),
        Text(l.mockControls, style: context.text.labelMedium, textAlign: TextAlign.center),
        const SizedBox(height: NsSpace.s2),
        Wrap(alignment: WrapAlignment.center, spacing: NsSpace.s2, children: [
          for (final (s, label) in [('approved', l.mockApprove), ('rejected', l.mockReject), ('re_kyc_due', l.mockReKyc)])
            OutlinedButton(
              key: ValueKey('mock-kyc-$s'),
              onPressed: () async {
                await guard(context, () => ref.read(dioProvider).post<dynamic>('/_mock/kyc/$s'));
                await ref.read(sessionProvider.notifier).refresh();
                ref.invalidate(kycProvider);
              },
              child: Text(label),
            ),
        ]),
      ],
    ]);
  }
}

String _secondIdLabel(BuildContext context, KycStateSecondId s) {
  final l = context.l10n;
  final type = switch (s.type) {
    SecondIdType.aadhaarDigilocker => l.aadhaar,
    SecondIdType.passport => l.passport,
    SecondIdType.voterId => l.voterId,
  };
  return l.secondIdDone(type, s.last4);
}

// ------------------------------------------------------------------ flow

class _KycFlow extends ConsumerStatefulWidget {
  const _KycFlow({required this.kyc, this.restart = false});
  final KycState kyc;
  final bool restart;
  @override
  ConsumerState<_KycFlow> createState() => _KycFlowState();
}

class _KycFlowState extends ConsumerState<_KycFlow> {
  late KycState _kyc = widget.kyc;
  late int _step = widget.restart ? 0 : firstOpenStep(widget.kyc.steps).index;

  void _update(KycState k) {
    setState(() {
      _kyc = k;
      _step = firstOpenStep(k.steps).index;
    });
  }

  Future<void> _reload() async {
    final k = await ref.read(apiProvider).getKyc();
    if (mounted) _update(k);
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final titles = [l.stepPan, l.stepSecondId, l.stepSelfie, l.stepLocation, l.stepProfile, l.stepBank, l.stepReview];
    Widget body(KycStep s) => switch (s) {
          KycStep.pan => _PanStep(done: _kyc.pan, onDone: _reload),
          KycStep.secondId => _SecondIdStep(onDone: _update),
          KycStep.selfie => _SelfieStep(onDone: _reload),
          KycStep.location => _LocationStep(onDone: _reload),
          KycStep.profile => _ProfileStep(onDone: _update),
          KycStep.bank => _BankStep(onDone: _reload),
          KycStep.review => _ReviewStep(kyc: _kyc, onSubmitted: (k) {
              ref.read(sessionProvider.notifier).refresh();
              ref.invalidate(kycProvider);
            }),
        };
    return ListView(children: [
      Padding(
        padding: const EdgeInsets.fromLTRB(NsSpace.s4, NsSpace.s4, NsSpace.s4, 0),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Text(l.kycIntro, style: context.text.bodyMedium),
          const SizedBox(height: NsSpace.s2),
          Row(children: [
            Icon(Icons.screenshot_monitor_rounded, size: 16, color: context.ns.mutedForeground),
            const SizedBox(width: 6),
            Expanded(child: Text(l.kycSecureNote, style: context.text.bodySmall?.copyWith(color: context.ns.mutedForeground))),
          ]),
        ]),
      ),
      Stepper(
        physics: const NeverScrollableScrollPhysics(),
        currentStep: _step,
        controlsBuilder: (_, _) => const SizedBox.shrink(),
        onStepTapped: (i) {
          // Users can go back to any finished step, but not skip ahead.
          if (i <= firstOpenStep(_kyc.steps).index) setState(() => _step = i);
        },
        steps: [
          for (final s in KycStep.values)
            Step(
              title: Text(titles[s.index]),
              subtitle: stepDone(_kyc.steps, s) ? Text(l.stepDone) : null,
              state: stepDone(_kyc.steps, s) ? StepState.complete : (s.index == _step ? StepState.editing : StepState.indexed),
              isActive: s.index <= _step,
              content: s.index == _step ? body(s) : const SizedBox.shrink(),
            ),
        ],
      ),
    ]);
  }
}

mixin _Busy<T extends ConsumerStatefulWidget> on ConsumerState<T> {
  bool busy = false;
  Map<String, String> errors = {};

  /// Runs [f]; maps an API error onto [errors] (field errors, else under [fallbackKey]).
  Future<R?> run<R>(Future<R> Function() f, {String fallbackKey = 'form'}) async {
    setState(() {
      busy = true;
      errors = {};
    });
    try {
      return await f();
    } on DioException catch (e) {
      final err = ApiException.from(e);
      if (mounted) setState(() => errors = err.fieldErrors.isEmpty ? {fallbackKey: err.message} : err.fieldErrors);
      return null;
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }
}

class _PanStep extends ConsumerStatefulWidget {
  const _PanStep({required this.done, required this.onDone});
  final KycStatePan? done;
  final VoidCallback onDone;
  @override
  ConsumerState<_PanStep> createState() => _PanStepState();
}

class _PanStepState extends ConsumerState<_PanStep> with _Busy {
  final _pan = TextEditingController();
  late final _name = TextEditingController(text: widget.done?.nameOnPan ?? ref.read(userProvider)?.name ?? '');
  DateTime? _dob;

  @override
  void dispose() {
    _pan.dispose();
    _name.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final l = context.l10n;
    final pan = _pan.text.trim().toUpperCase();
    setState(() => errors = {
          if (!Validators.panRe.hasMatch(pan)) 'pan': l.errPan,
          if (!Validators.name(_name.text)) 'name': l.errName,
          if (_dob == null || !isAdult(_dob!, clk.clock.now())) 'dob': l.errDob,
        });
    if (errors.isNotEmpty) return;
    final r = await run(() => ref.read(apiProvider).postKycPan(body: PanVerifyRequest(pan: pan, dob: _dob!.toIso8601String().substring(0, 10), name: _name.text.trim())));
    if (r != null) widget.onDone();
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      if (widget.done != null) Padding(padding: const EdgeInsets.only(bottom: NsSpace.s3), child: Notice(l.panVerified(Fmt.maskLast4('XXXXXX${widget.done!.last4}'), widget.done!.nameOnPan), kind: NoticeKind.success)),
      TextField(
        controller: _pan,
        textCapitalization: TextCapitalization.characters,
        autocorrect: false,
        enableSuggestions: false,
        maxLength: 10,
        inputFormatters: [FilteringTextInputFormatter.allow(RegExp('[A-Za-z0-9]')), _UpperCase()],
        decoration: InputDecoration(labelText: l.panNumber, hintText: 'ABCDE1234F', errorText: errors['pan'], counterText: ''),
      ),
      const SizedBox(height: NsSpace.s3),
      TextField(controller: _name, textCapitalization: TextCapitalization.words, decoration: InputDecoration(labelText: l.nameAsOnPan, errorText: errors['name'])),
      const SizedBox(height: NsSpace.s3),
      InkWell(
        onTap: () async {
          final now = clk.clock.now();
          final d = await showDatePicker(
            context: context,
            initialDate: _dob ?? DateTime(now.year - 25),
            firstDate: DateTime(1920),
            lastDate: DateTime(now.year - 18, now.month, now.day),
            initialEntryMode: DatePickerEntryMode.input,
            // Indian date order (DD/MM/YYYY) in English; Hindi already uses it.
            locale: context.lang == 'hi' ? null : const Locale('en', 'IN'),
          );
          if (d != null) setState(() => _dob = d);
        },
        child: InputDecorator(
          decoration: InputDecoration(labelText: l.dob, errorText: errors['dob'], suffixIcon: const Icon(Icons.calendar_today_rounded)),
          child: Text(_dob == null ? '' : Fmt.date(_dob!)),
        ),
      ),
      if (errors['form'] != null) Padding(padding: const EdgeInsets.only(top: NsSpace.s2), child: Notice(errors['form']!, kind: NoticeKind.danger)),
      const SizedBox(height: NsSpace.s4),
      BusyButton(label: l.verifyPan, busy: busy, onPressed: _submit),
    ]);
  }
}

class _UpperCase extends TextInputFormatter {
  @override
  TextEditingValue formatEditUpdate(TextEditingValue oldValue, TextEditingValue newValue) => newValue.copyWith(text: newValue.text.toUpperCase());
}

class _SecondIdStep extends ConsumerStatefulWidget {
  const _SecondIdStep({required this.onDone});
  final ValueChanged<KycState> onDone;
  @override
  ConsumerState<_SecondIdStep> createState() => _SecondIdStepState();
}

class _SecondIdStepState extends ConsumerState<_SecondIdStep> with _Busy {
  SecondIdRequestType _type = SecondIdRequestType.passport;
  final _number = TextEditingController();
  String? _front;
  String? _back;
  bool _uploading = false;

  @override
  void dispose() {
    _number.dispose();
    super.dispose();
  }

  Future<void> _digilocker() async {
    final api = ref.read(apiProvider);
    final env = ref.read(envProvider);
    final start = await run(api.postKycDigilockerStart);
    if (start == null || !mounted) return;
    final uri = Uri.parse(start.redirectUrl);
    if (!env.useMocks) {
      // DigiLocker returns to nsexchange://kyc/digilocker?code=…; the platform hands the
      // link back to the app, which resumes here. Code exchange happens server-side.
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    }
    final k = await run(() => api.postKycDigilockerComplete(body: {'code': uri.queryParameters['code'] ?? ''}));
    if (k != null) widget.onDone(k);
  }

  Future<void> _pick(bool front) async {
    final img = await ImagePicker().pickImage(source: ImageSource.camera, maxWidth: 2000, imageQuality: 85);
    if (img == null || !mounted) return;
    setState(() => _uploading = true);
    final bytes = await img.readAsBytes();
    final r = await run(() => ref.read(apiProvider).postKycUploads(file: MultipartFile.fromBytes(bytes, filename: img.name)));
    if (!mounted) return;
    setState(() {
      _uploading = false;
      if (r != null) front ? _front = r.fileId : _back = r.fileId;
    });
  }

  Future<void> _submit() async {
    final l = context.l10n;
    setState(() => errors = {
          if (_number.text.trim().length < 6) 'number': l.errRequired,
          if (_front == null) 'front': l.errFront,
        });
    if (errors.isNotEmpty) return;
    final k = await run(() => ref.read(apiProvider).postKycSecondId(body: SecondIdRequest(type: _type, number: _number.text.trim(), frontImageId: _front!, backImageId: _back)));
    if (k != null) widget.onDone(k);
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    Widget photo(String label, String? id, bool front) => OutlinedButton(
          onPressed: busy || _uploading ? null : () => _pick(front),
          child: Row(children: [
            Icon(id == null ? Icons.photo_camera_outlined : Icons.check_circle_rounded, color: id == null ? null : context.ns.up),
            const SizedBox(width: NsSpace.s2),
            Expanded(child: Text(id == null ? '$label · ${l.chooseFile}' : '$label · ${l.uploaded}')),
          ]),
        );
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      SectionCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Text(l.useDigilocker, style: context.text.titleSmall),
          const SizedBox(height: NsSpace.s1),
          Text(l.digilockerNote, style: context.text.bodySmall),
          const SizedBox(height: NsSpace.s3),
          BusyButton(label: l.continueDigilocker, busy: busy, onPressed: _digilocker),
        ]),
      ),
      const SizedBox(height: NsSpace.s4),
      Text(l.orUploadId, style: context.text.titleSmall),
      const SizedBox(height: NsSpace.s2),
      SegmentedButton<SecondIdRequestType>(
        segments: [
          ButtonSegment(value: SecondIdRequestType.passport, label: Text(l.passport)),
          ButtonSegment(value: SecondIdRequestType.voterId, label: Text(l.voterId)),
        ],
        selected: {_type},
        onSelectionChanged: (s) => setState(() => _type = s.first),
      ),
      const SizedBox(height: NsSpace.s3),
      TextField(
        controller: _number,
        textCapitalization: TextCapitalization.characters,
        autocorrect: false,
        decoration: InputDecoration(labelText: l.idNumber, errorText: errors['number']),
      ),
      const SizedBox(height: NsSpace.s3),
      photo(l.frontPhoto, _front, true),
      if (errors['front'] != null) Text(errors['front']!, style: TextStyle(color: context.colors.error)),
      const SizedBox(height: NsSpace.s2),
      photo('${l.backPhoto} (${l.optional})', _back, false),
      if (errors['form'] != null) Padding(padding: const EdgeInsets.only(top: NsSpace.s2), child: Notice(errors['form']!, kind: NoticeKind.danger)),
      const SizedBox(height: NsSpace.s3),
      BusyButton(label: l.submit, busy: busy || _uploading, onPressed: _submit),
    ]);
  }
}

class _SelfieStep extends ConsumerStatefulWidget {
  const _SelfieStep({required this.onDone});
  final VoidCallback onDone;
  @override
  ConsumerState<_SelfieStep> createState() => _SelfieStepState();
}

class _SelfieStepState extends ConsumerState<_SelfieStep> with _Busy {
  String? _failed;

  Future<void> _go() async {
    final api = ref.read(apiProvider);
    final env = ref.read(envProvider);
    // The production build hands vendorToken to the liveness vendor's SDK, which runs the
    // active check and posts its verdict to our server. Here the front camera captures a
    // still, which the server forwards to the vendor with the session id.
    final session = await run(api.postKycLivenessSession);
    if (session == null || !mounted) return;
    String? imageId;
    if (!env.useMocks) {
      final img = await ImagePicker().pickImage(source: ImageSource.camera, preferredCameraDevice: CameraDevice.front, maxWidth: 1280, imageQuality: 85);
      if (img == null || !mounted) return;
      final bytes = await img.readAsBytes();
      final up = await run(() => api.postKycUploads(file: MultipartFile.fromBytes(bytes, filename: 'selfie.jpg')));
      if (up == null) return;
      imageId = up.fileId;
    }
    final r = await run(() => api.postKycLivenessResult(body: {'sessionId': session.sessionId, 'imageId': ?imageId}));
    if (r == null || !mounted) return;
    if (r.passed) {
      widget.onDone();
    } else {
      setState(() => _failed = r.reason ?? '');
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Icon(Icons.face_retouching_natural_rounded, size: 64, color: context.colors.primary),
      const SizedBox(height: NsSpace.s2),
      Text(l.selfieBody),
      if (_failed != null) Padding(padding: const EdgeInsets.only(top: NsSpace.s3), child: Notice(l.selfieFailed(_failed!), kind: NoticeKind.danger)),
      if (errors['form'] != null) Padding(padding: const EdgeInsets.only(top: NsSpace.s3), child: Notice(errors['form']!, kind: NoticeKind.danger)),
      const SizedBox(height: NsSpace.s3),
      BusyButton(label: l.takeSelfie, icon: Icons.photo_camera_front_outlined, busy: busy, onPressed: _go),
    ]);
  }
}

class _LocationStep extends ConsumerStatefulWidget {
  const _LocationStep({required this.onDone});
  final VoidCallback onDone;
  @override
  ConsumerState<_LocationStep> createState() => _LocationStepState();
}

class _LocationStepState extends ConsumerState<_LocationStep> with _Busy {
  bool _denied = false;

  Future<void> _send({Position? pos, String? unavailable}) async {
    final r = await run(() => ref.read(apiProvider).postKycLocation(
          body: LocationConsentRequest(
            consent: pos != null,
            latitude: pos?.latitude,
            longitude: pos?.longitude,
            accuracyM: pos?.accuracy,
            unavailableReason: unavailable,
          ),
        ));
    if (r == null || !mounted) return;
    toast(context, context.l10n.locationDone(r.city ?? r.ip));
    widget.onDone();
  }

  Future<void> _share() async {
    if (ref.read(envProvider).useMocks) {
      return _send(pos: Position(latitude: 19.076, longitude: 72.8777, accuracy: 25, timestamp: clk.clock.now(), altitude: 0, altitudeAccuracy: 0, heading: 0, headingAccuracy: 0, speed: 0, speedAccuracy: 0));
    }
    setState(() => busy = true);
    try {
      if (!await Geolocator.isLocationServiceEnabled()) throw 'service_off';
      var perm = await Geolocator.checkPermission();
      if (perm == LocationPermission.denied) perm = await Geolocator.requestPermission();
      if (perm == LocationPermission.denied || perm == LocationPermission.deniedForever) throw 'permission_denied';
      final pos = await Geolocator.getCurrentPosition(locationSettings: const LocationSettings(accuracy: LocationAccuracy.medium, timeLimit: Duration(seconds: 15)));
      setState(() => busy = false);
      await _send(pos: pos);
    } catch (_) {
      if (mounted) {
        setState(() {
          busy = false;
          _denied = true;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Text(l.locationBody),
      if (_denied) Padding(padding: const EdgeInsets.only(top: NsSpace.s3), child: Notice(l.locationDenied, kind: NoticeKind.warning)),
      if (errors['form'] != null) Padding(padding: const EdgeInsets.only(top: NsSpace.s3), child: Notice(errors['form']!, kind: NoticeKind.danger)),
      const SizedBox(height: NsSpace.s3),
      BusyButton(label: l.allowLocation, icon: Icons.my_location_rounded, busy: busy, onPressed: _share),
      if (_denied) TextButton(onPressed: busy ? null : () => _send(unavailable: 'permission_denied'), child: Text(l.continueWithoutLocation)),
    ]);
  }
}

class _ProfileStep extends ConsumerStatefulWidget {
  const _ProfileStep({required this.onDone});
  final ValueChanged<KycState> onDone;
  @override
  ConsumerState<_ProfileStep> createState() => _ProfileStepState();
}

class _ProfileStepState extends ConsumerState<_ProfileStep> with _Busy {
  Occupation? _occ;
  IncomeRange? _inc;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final occs = {
      Occupation.salaried: l.occSalaried,
      Occupation.selfEmployed: l.occSelfEmployed,
      Occupation.business: l.occBusiness,
      Occupation.professional: l.occProfessional,
      Occupation.student: l.occStudent,
      Occupation.retired: l.occRetired,
      Occupation.homemaker: l.occHomemaker,
      Occupation.other: l.reasonOther,
    };
    final incs = {
      IncomeRange.below1l: l.incBelow1l,
      IncomeRange.v1l5l: l.inc1l5l,
      IncomeRange.v5l10l: l.inc5l10l,
      IncomeRange.v10l25l: l.inc10l25l,
      IncomeRange.v25l1cr: l.inc25l1cr,
      IncomeRange.above1cr: l.incAbove1cr,
    };
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      DropdownButtonFormField<Occupation>(
        initialValue: _occ,
        isExpanded: true,
        decoration: InputDecoration(labelText: l.occupation, errorText: errors['occupation']),
        items: [for (final e in occs.entries) DropdownMenuItem(value: e.key, child: Text(e.value))],
        onChanged: (v) => setState(() => _occ = v),
      ),
      const SizedBox(height: NsSpace.s3),
      DropdownButtonFormField<IncomeRange>(
        initialValue: _inc,
        isExpanded: true,
        decoration: InputDecoration(labelText: l.incomeRange, errorText: errors['incomeRange']),
        items: [for (final e in incs.entries) DropdownMenuItem(value: e.key, child: Text(e.value))],
        onChanged: (v) => setState(() => _inc = v),
      ),
      if (errors['form'] != null) Padding(padding: const EdgeInsets.only(top: NsSpace.s2), child: Notice(errors['form']!, kind: NoticeKind.danger)),
      const SizedBox(height: NsSpace.s3),
      BusyButton(
        label: l.continueLabel,
        busy: busy,
        onPressed: () async {
          setState(() => errors = {if (_occ == null) 'occupation': l.errRequired, if (_inc == null) 'incomeRange': l.errRequired});
          if (errors.isNotEmpty) return;
          final k = await run(() => ref.read(apiProvider).postKycProfile(body: KycProfileRequest(occupation: _occ!, incomeRange: _inc!)));
          if (k != null) widget.onDone(k);
        },
      ),
    ]);
  }
}

class _BankStep extends ConsumerStatefulWidget {
  const _BankStep({required this.onDone});
  final VoidCallback onDone;
  @override
  ConsumerState<_BankStep> createState() => _BankStepState();
}

class _BankStepState extends ConsumerState<_BankStep> with _Busy {
  final _acct = TextEditingController();
  final _acct2 = TextEditingController();
  final _ifsc = TextEditingController();
  PennyDropResponse? _mismatch;

  @override
  void dispose() {
    _acct.dispose();
    _acct2.dispose();
    _ifsc.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final l = context.l10n;
    final ifsc = _ifsc.text.trim().toUpperCase();
    setState(() {
      _mismatch = null;
      errors = {
        if (!RegExp(r'^\d{9,18}$').hasMatch(_acct.text.trim())) 'accountNumber': l.errAccount,
        if (_acct.text.trim() != _acct2.text.trim()) 'confirm': l.errAccountMatch,
        if (!Validators.ifscRe.hasMatch(ifsc)) 'ifsc': l.errIfsc,
      };
    });
    if (errors.isNotEmpty) return;
    final r = await run(() => ref.read(apiProvider).postKycBankPennyDrop(body: PennyDropRequest(accountNumber: _acct.text.trim(), ifsc: ifsc)));
    if (r == null || !mounted) return;
    if (r.matched) {
      widget.onDone();
    } else {
      setState(() => _mismatch = r);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Text(l.bankBody),
      const SizedBox(height: NsSpace.s3),
      TextField(
        controller: _acct,
        keyboardType: TextInputType.number,
        obscureText: true,
        inputFormatters: [FilteringTextInputFormatter.digitsOnly],
        decoration: InputDecoration(labelText: l.accountNumber, errorText: errors['accountNumber']),
      ),
      const SizedBox(height: NsSpace.s3),
      TextField(
        controller: _acct2,
        keyboardType: TextInputType.number,
        inputFormatters: [FilteringTextInputFormatter.digitsOnly],
        decoration: InputDecoration(labelText: l.confirmAccountNumber, errorText: errors['confirm']),
      ),
      const SizedBox(height: NsSpace.s3),
      TextField(
        controller: _ifsc,
        textCapitalization: TextCapitalization.characters,
        maxLength: 11,
        inputFormatters: [_UpperCase()],
        decoration: InputDecoration(labelText: l.ifsc, hintText: 'HDFC0001234', errorText: errors['ifsc'], counterText: ''),
      ),
      if (_mismatch != null) Padding(padding: const EdgeInsets.only(top: NsSpace.s2), child: Notice(l.nameMismatch(_mismatch!.nameAtBank, _mismatch!.nameOnPan), kind: NoticeKind.danger)),
      if (errors['form'] != null) Padding(padding: const EdgeInsets.only(top: NsSpace.s2), child: Notice(errors['form']!, kind: NoticeKind.danger)),
      const SizedBox(height: NsSpace.s3),
      BusyButton(label: l.verifyBank, busy: busy, onPressed: _submit),
    ]);
  }
}

class _ReviewStep extends ConsumerStatefulWidget {
  const _ReviewStep({required this.kyc, required this.onSubmitted});
  final KycState kyc;
  final ValueChanged<KycState> onSubmitted;
  @override
  ConsumerState<_ReviewStep> createState() => _ReviewStepState();
}

class _ReviewStepState extends ConsumerState<_ReviewStep> with _Busy {
  bool _declared = false;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final k = widget.kyc;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      if (k.pan != null) KeyValueRow('PAN', '${Fmt.maskLast4('XXXXXX${k.pan!.last4}')} · ${k.pan!.nameOnPan}'),
      if (k.secondId != null) KeyValueRow(l.stepSecondId, _secondIdLabel(context, k.secondId!)),
      KeyValueRow(l.stepSelfie, l.selfiePassed),
      if (k.bank != null) KeyValueRow(l.stepBank, '${k.bank!.bankName} ${Fmt.account(k.bank!.accountLast4)}'),
      CheckboxListTile(
        value: _declared,
        contentPadding: EdgeInsets.zero,
        controlAffinity: ListTileControlAffinity.leading,
        onChanged: (v) => setState(() => _declared = v ?? false),
        title: Text(l.kycDeclaration, style: context.text.bodySmall),
      ),
      if (errors['form'] != null) Notice(errors['form']!, kind: NoticeKind.danger),
      const SizedBox(height: NsSpace.s2),
      BusyButton(
        label: l.kycSubmit,
        busy: busy,
        onPressed: _declared
            ? () async {
                final r = await run(ref.read(apiProvider).postKycSubmit);
                if (r != null) widget.onSubmitted(r);
              }
            : null,
      ),
    ]);
  }
}
