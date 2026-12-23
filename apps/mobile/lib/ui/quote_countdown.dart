import 'package:clock/clock.dart' as clk;
import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../theme/app_theme.dart';
import 'common.dart';

/// Seconds left on a quote, with a progress bar. Calls [onExpired] once at zero.
class QuoteCountdown extends StatefulWidget {
  const QuoteCountdown({super.key, required this.expiresAt, required this.ttlSec, required this.onExpired});
  final DateTime expiresAt;
  final int ttlSec;
  final VoidCallback onExpired;

  @override
  State<QuoteCountdown> createState() => _QuoteCountdownState();
}

class _QuoteCountdownState extends State<QuoteCountdown> {
  Timer? _t;
  bool _fired = false;

  @override
  void initState() {
    super.initState();
    _t = Timer.periodic(const Duration(milliseconds: 250), (_) {
      if (!mounted) return;
      setState(() {});
      if (!_fired && !clk.clock.now().toUtc().isBefore(widget.expiresAt)) {
        _fired = true;
        widget.onExpired();
      }
    });
  }

  @override
  void didUpdateWidget(QuoteCountdown old) {
    super.didUpdateWidget(old);
    if (old.expiresAt != widget.expiresAt) _fired = false;
  }

  @override
  void dispose() {
    _t?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final left = widget.expiresAt.difference(clk.clock.now().toUtc());
    final secs = left.isNegative ? 0 : (left.inMilliseconds / 1000).ceil();
    final l = context.l10n;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      LinearProgressIndicator(value: (left.inMilliseconds / (widget.ttlSec * 1000)).clamp(0, 1).toDouble()),
      const SizedBox(height: 4),
      // Announced only when the whole number changes, not every 250 ms.
      Text(secs == 0 ? l.quoteExpired : l.quoteExpiresIn('$secs'), style: context.text.bodySmall?.copyWith(color: secs <= 3 ? context.ns.warning : null)),
    ]);
  }
}
