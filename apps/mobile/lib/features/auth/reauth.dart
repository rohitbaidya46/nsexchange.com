import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../api/api_error.dart';
import '../../api/generated/models.g.dart';
import '../../core/validators.dart';
import '../../state/providers.dart';
import '../../theme/app_theme.dart';
import '../../theme/tokens.g.dart';
import '../../ui/common.dart';

/// Step-up confirmation before withdrawals, Sell to bank, P2P release, account closure.
/// Returns a short-lived X-Reauth-Token, or null if the user backed out.
Future<String?> reauthenticate(BuildContext context, {required String purpose, bool withPassword = false}) =>
    showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (_) => _ReauthSheet(purpose: purpose, withPassword: withPassword),
    );

class _ReauthSheet extends ConsumerStatefulWidget {
  const _ReauthSheet({required this.purpose, required this.withPassword});
  final String purpose;
  final bool withPassword;

  @override
  ConsumerState<_ReauthSheet> createState() => _ReauthSheetState();
}

class _ReauthSheetState extends ConsumerState<_ReauthSheet> {
  final _pw = TextEditingController();
  final _code = TextEditingController();
  String? _error;
  bool _busy = false;

  @override
  void dispose() {
    _pw.dispose();
    _code.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!Validators.code6(_code.text) || (widget.withPassword && _pw.text.isEmpty)) {
      setState(() => _error = context.l10n.errCode);
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final r = await ref.read(apiProvider).postAuthReauth(
            body: ReauthRequest(password: widget.withPassword ? _pw.text : null, totp: _code.text.trim(), purpose: widget.purpose),
          );
      if (mounted) Navigator.pop(context, r.reauthToken);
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
    return Padding(
      padding: EdgeInsets.fromLTRB(NsSpace.s4, 0, NsSpace.s4, MediaQuery.viewInsetsOf(context).bottom + NsSpace.s4),
      child: _Secure(
        onInit: security.pushSecure,
        onDispose: security.popSecure,
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Row(children: [
            Icon(Icons.shield_outlined, color: context.colors.primary),
            const SizedBox(width: NsSpace.s2),
            Text(l.reauthTitle, style: context.text.titleLarge),
          ]),
          const SizedBox(height: NsSpace.s2),
          Text(widget.withPassword ? l.reauthWithPassword : l.reauthSub),
          const SizedBox(height: NsSpace.s4),
          if (widget.withPassword) ...[
            TextField(controller: _pw, obscureText: true, autofillHints: const [AutofillHints.password], decoration: InputDecoration(labelText: l.password)),
            const SizedBox(height: NsSpace.s3),
          ],
          CodeField(controller: _code, label: l.totpTitle, errorText: _error, autofocus: true, onCompleted: (_) => _submit()),
          const SizedBox(height: NsSpace.s4),
          BusyButton(label: l.confirm, busy: _busy, onPressed: _submit),
          TextButton(onPressed: () => Navigator.pop(context), child: Text(l.cancel)),
        ]),
      ),
    );
  }
}

class _Secure extends StatefulWidget {
  const _Secure({required this.onInit, required this.onDispose, required this.child});
  final Future<void> Function() onInit;
  final Future<void> Function() onDispose;
  final Widget child;
  @override
  State<_Secure> createState() => _SecureState();
}

class _SecureState extends State<_Secure> {
  @override
  void initState() {
    super.initState();
    widget.onInit();
  }

  @override
  void dispose() {
    widget.onDispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => widget.child;
}

/// Runs [action] with a reauth token, asking for one first. Shows errors.
Future<T?> withReauth<T>(BuildContext context, String purpose, Future<T> Function(String token) action, {bool withPassword = false}) async {
  final token = await reauthenticate(context, purpose: purpose, withPassword: withPassword);
  if (token == null || !context.mounted) return null;
  return guard(context, () => action(token));
}
