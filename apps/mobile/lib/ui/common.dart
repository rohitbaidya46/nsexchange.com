import 'package:dio/dio.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../api/api_error.dart';
import '../l10n/gen/app_localizations.dart';
import '../theme/app_theme.dart';
import '../theme/tokens.g.dart';

extension L10nX on BuildContext {
  L10n get l10n => L10n.of(this);
  String get lang => Localizations.localeOf(this).languageCode;
}

/// Shows loading, error (with retry) and data states for an AsyncValue.
/// Every screen uses this so none is left blank while loading or failing.
class AsyncView<T> extends StatelessWidget {
  const AsyncView({super.key, required this.value, required this.data, this.onRetry, this.loading, this.isEmpty, this.empty});

  final AsyncValue<T> value;
  final Widget Function(T data) data;
  final VoidCallback? onRetry;
  final Widget? loading;
  final bool Function(T data)? isEmpty;
  final Widget? empty;

  @override
  Widget build(BuildContext context) {
    // Keep showing the last data while refreshing, so lists don't flash.
    if (value.hasValue) {
      final v = value.requireValue;
      if (isEmpty?.call(v) ?? false) return empty ?? EmptyState(title: context.l10n.emptyTitle);
      return data(v);
    }
    if (value.hasError) return ErrorState(error: value.error!, onRetry: onRetry);
    return loading ?? const LoadingState();
  }
}

class LoadingState extends StatelessWidget {
  const LoadingState({super.key, this.label});
  final String? label;

  @override
  Widget build(BuildContext context) => Center(
        child: Semantics(
          label: label ?? context.l10n.loading,
          liveRegion: true,
          child: const Padding(padding: EdgeInsets.all(NsSpace.s8), child: CircularProgressIndicator()),
        ),
      );
}

class EmptyState extends StatelessWidget {
  const EmptyState({super.key, required this.title, this.body, this.icon = Icons.inbox_outlined, this.action});
  final String title;
  final String? body;
  final IconData icon;
  final Widget? action;

  @override
  Widget build(BuildContext context) => Center(
        child: Padding(
          padding: const EdgeInsets.all(NsSpace.s8),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Icon(icon, size: 40, color: context.ns.mutedForeground),
            const SizedBox(height: NsSpace.s3),
            Text(title, style: context.text.titleMedium, textAlign: TextAlign.center),
            if (body != null) ...[
              const SizedBox(height: NsSpace.s2),
              Text(body!, style: context.text.bodyMedium?.copyWith(color: context.ns.mutedForeground), textAlign: TextAlign.center),
            ],
            if (action != null) ...[const SizedBox(height: NsSpace.s4), action!],
          ]),
        ),
      );
}

class ErrorState extends StatelessWidget {
  const ErrorState({super.key, required this.error, this.onRetry});
  final Object error;
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context) {
    final e = ApiException.from(error);
    return EmptyState(
      icon: e.isOffline ? Icons.wifi_off_rounded : Icons.error_outline_rounded,
      title: context.l10n.errorTitle,
      body: e.message,
      action: onRetry == null ? null : OutlinedButton(onPressed: onRetry, child: Text(context.l10n.retry)),
    );
  }
}

/// The mandatory crypto risk line.
class RiskBanner extends StatelessWidget {
  const RiskBanner({super.key, this.compact = false});
  final bool compact;

  @override
  Widget build(BuildContext context) => Semantics(
        container: true,
        child: Container(
          width: double.infinity,
          padding: EdgeInsets.all(compact ? NsSpace.s2 : NsSpace.s3),
          decoration: BoxDecoration(
            color: context.ns.warning.withValues(alpha: 0.10),
            borderRadius: BorderRadius.circular(NsRadius.md),
            border: Border.all(color: context.ns.warning.withValues(alpha: 0.4)),
          ),
          child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Icon(Icons.warning_amber_rounded, size: 18, color: context.ns.warning),
            const SizedBox(width: NsSpace.s2),
            Expanded(child: Text(context.l10n.riskWarning, style: context.text.bodySmall?.copyWith(color: context.colors.onSurface))),
          ]),
        ),
      );
}

/// A tinted notice box (info / warning / danger / success).
enum NoticeKind { info, warning, danger, success }

class Notice extends StatelessWidget {
  const Notice(this.text, {super.key, this.kind = NoticeKind.info, this.title, this.action});
  final String text;
  final String? title;
  final NoticeKind kind;
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    final (color, icon) = switch (kind) {
      NoticeKind.info => (context.colors.primary, Icons.info_outline_rounded),
      NoticeKind.warning => (context.ns.warning, Icons.warning_amber_rounded),
      NoticeKind.danger => (context.colors.error, Icons.gpp_maybe_outlined),
      NoticeKind.success => (context.ns.up, Icons.check_circle_outline_rounded),
    };
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(NsSpace.s3),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.10),
        borderRadius: BorderRadius.circular(NsRadius.md),
        border: Border.all(color: color.withValues(alpha: 0.45)),
      ),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Icon(icon, size: 20, color: color),
        const SizedBox(width: NsSpace.s2),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            if (title != null) Text(title!, style: context.text.titleSmall?.copyWith(fontWeight: FontWeight.w600)),
            Text(text, style: context.text.bodyMedium),
            if (action != null) Padding(padding: const EdgeInsets.only(top: NsSpace.s2), child: action),
          ]),
        ),
      ]),
    );
  }
}

/// Card with an optional title.
class SectionCard extends StatelessWidget {
  const SectionCard({super.key, this.title, this.trailing, required this.child, this.padding = const EdgeInsets.all(NsSpace.s4)});
  final String? title;
  final Widget? trailing;
  final Widget child;
  final EdgeInsets padding;

  @override
  Widget build(BuildContext context) => Card(
        child: Padding(
          padding: padding,
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            if (title != null)
              Padding(
                padding: const EdgeInsets.only(bottom: NsSpace.s3),
                child: Row(children: [
                  Expanded(child: Semantics(header: true, child: Text(title!, style: context.text.titleMedium))),
                  ?trailing,
                ]),
              ),
            child,
          ]),
        ),
      );
}

/// Label on the left, value on the right; used for breakdowns and receipts.
class KeyValueRow extends StatelessWidget {
  const KeyValueRow(this.label, this.value, {super.key, this.emphasis = false, this.valueColor, this.copyable = false});
  final String label;
  final String value;
  final bool emphasis;
  final Color? valueColor;
  final bool copyable;

  @override
  Widget build(BuildContext context) {
    final style = (emphasis ? context.text.titleMedium : context.text.bodyMedium)?.copyWith(
      color: valueColor,
      fontFeatures: const [FontFeature.tabularFigures()],
    );
    return MergeSemantics(
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: NsSpace.s1 + 2),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Expanded(child: Text(label, style: context.text.bodyMedium?.copyWith(color: context.ns.mutedForeground))),
          const SizedBox(width: NsSpace.s3),
          Flexible(child: Text(value, style: style, textAlign: TextAlign.end)),
          if (copyable) CopyButton(value: value),
        ]),
      ),
    );
  }
}

class CopyButton extends StatelessWidget {
  const CopyButton({super.key, required this.value, this.label});
  final String value;
  final String? label;

  @override
  Widget build(BuildContext context) => IconButton(
        tooltip: label ?? context.l10n.copy,
        visualDensity: VisualDensity.compact,
        icon: const Icon(Icons.copy_rounded, size: 18),
        onPressed: () async {
          await Clipboard.setData(ClipboardData(text: value));
          if (context.mounted) toast(context, context.l10n.copied);
        },
      );
}

void toast(BuildContext context, String message, {bool error = false}) {
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(
      content: Text(message),
      backgroundColor: error ? context.colors.error : null,
    ));
}

/// Shows an API error as a snackbar.
void showError(BuildContext context, Object error) => toast(context, ApiException.from(error).message, error: true);

/// Runs [action], showing errors as a snackbar. Returns null on failure.
Future<T?> guard<T>(BuildContext context, Future<T> Function() action) async {
  try {
    return await action();
  } on DioException catch (e) {
    if (context.mounted) showError(context, e);
  } on ApiException catch (e) {
    if (context.mounted) showError(context, e);
  }
  return null;
}

/// 6-digit code input (OTP / TOTP) with numeric keyboard and autofill.
class CodeField extends StatelessWidget {
  const CodeField({super.key, required this.controller, required this.label, this.errorText, this.onCompleted, this.autofocus = false, this.sms = false});
  final TextEditingController controller;
  final String label;
  final String? errorText;
  final ValueChanged<String>? onCompleted;
  final bool autofocus;
  final bool sms;

  @override
  Widget build(BuildContext context) => TextField(
        controller: controller,
        autofocus: autofocus,
        keyboardType: TextInputType.number,
        textInputAction: TextInputAction.done,
        autofillHints: [sms ? AutofillHints.oneTimeCode : AutofillHints.oneTimeCode],
        inputFormatters: [FilteringTextInputFormatter.digitsOnly, LengthLimitingTextInputFormatter(6)],
        style: context.text.headlineSmall?.copyWith(letterSpacing: 8, fontFeatures: const [FontFeature.tabularFigures()]),
        decoration: InputDecoration(labelText: label, errorText: errorText, counterText: ''),
        onChanged: (v) {
          if (v.length == 6) onCompleted?.call(v);
        },
      );
}

/// Primary button with a busy state.
class BusyButton extends StatelessWidget {
  const BusyButton({super.key, required this.label, required this.onPressed, this.busy = false, this.danger = false, this.icon});
  final String label;
  final VoidCallback? onPressed;
  final bool busy;
  final bool danger;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    final child = busy
        ? SizedBox.square(dimension: 20, child: CircularProgressIndicator(strokeWidth: 2, color: context.colors.onPrimary))
        : (icon == null
            ? Text(label, textAlign: TextAlign.center)
            // Flexible so long labels (Hindi, large text sizes) wrap instead of overflowing.
            : Row(mainAxisSize: MainAxisSize.min, children: [Icon(icon, size: 18), const SizedBox(width: 8), Flexible(child: Text(label, textAlign: TextAlign.center))]));
    return SizedBox(
      width: double.infinity,
      child: FilledButton(
        style: danger ? FilledButton.styleFrom(backgroundColor: context.colors.error, foregroundColor: context.colors.onError) : null,
        onPressed: busy ? null : onPressed,
        child: Semantics(label: busy ? context.l10n.loading : null, child: child),
      ),
    );
  }
}

/// Status pill.
class StatusChip extends StatelessWidget {
  const StatusChip(this.label, {super.key, this.color});
  final String label;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    final c = color ?? context.ns.mutedForeground;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: NsSpace.s2, vertical: 2),
      decoration: BoxDecoration(color: c.withValues(alpha: 0.14), borderRadius: BorderRadius.circular(NsRadius.full)),
      child: Text(label, style: context.text.labelSmall?.copyWith(color: c, fontWeight: FontWeight.w600)),
    );
  }
}

/// Coin badge: a circle with the asset's first letter (no third-party logos).
class AssetIcon extends StatelessWidget {
  const AssetIcon(this.asset, {super.key, this.size = 32});
  final String asset;
  final double size;

  static const _colors = {'BTC': Color(0xFFF7931A), 'ETH': Color(0xFF627EEA), 'USDT': Color(0xFF26A17B), 'INR': Color(0xFF3D6BFF)};

  @override
  Widget build(BuildContext context) {
    final c = _colors[asset] ?? context.colors.primary;
    return ExcludeSemantics(
      child: CircleAvatar(
        radius: size / 2,
        backgroundColor: c.withValues(alpha: 0.18),
        child: Text(asset == 'INR' ? '₹' : asset.substring(0, 1), style: TextStyle(color: c, fontWeight: FontWeight.w700, fontSize: size * 0.42)),
      ),
    );
  }
}

/// The NS Exchange mark (two chevrons), drawn so no SVG package is needed.
class BrandMark extends StatelessWidget {
  const BrandMark({super.key, this.size = 32});
  final double size;

  @override
  Widget build(BuildContext context) => Semantics(
        label: 'NS Exchange',
        image: true,
        child: CustomPaint(size: Size(size, size * 435 / 576), painter: _MarkPainter()),
      );
}

class _MarkPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final sx = size.width / 576, sy = size.height / 435;
    Path poly(List<List<double>> pts) => Path()
      ..addPolygon([for (final p in pts) Offset(p[0] * sx, p[1] * sy)], true);
    canvas.drawPath(poly([[0, 200], [200, 0], [400, 200], [338, 262], [200, 124], [63, 262]]), Paint()..color = NsBrand.gold);
    canvas.drawPath(poly([[176, 235], [238, 173], [376, 311], [514, 173], [576, 235], [376, 435]]), Paint()..color = NsBrand.blue);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

/// Shows the footer legal lines.
class LegalFooter extends ConsumerWidget {
  const LegalFooter({super.key, this.fiuRegNo = ''});
  final String fiuRegNo;

  @override
  Widget build(BuildContext context, WidgetRef ref) => Padding(
        padding: const EdgeInsets.symmetric(vertical: NsSpace.s4),
        child: Column(children: [
          Text(context.l10n.copyright, style: context.text.bodySmall, textAlign: TextAlign.center),
          // Hidden until FIU-IND issues the registration number.
          if (fiuRegNo.isNotEmpty) Text(context.l10n.fiuRegistered(fiuRegNo), style: context.text.bodySmall, textAlign: TextAlign.center),
        ]),
      );
}

/// Pop back, or go to [fallback] when the screen was opened directly (deep link, notification).
void popOr(BuildContext context, String fallback) {
  if (context.canPop()) {
    context.pop();
  } else {
    context.go(fallback);
  }
}
