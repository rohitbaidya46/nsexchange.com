import 'package:material_ui/material_ui.dart';

import '../api/generated/models.g.dart';
import '../core/format.dart';
import '../theme/app_theme.dart';
import '../theme/tokens.g.dart';
import 'common.dart';

/// Lightweight 24h sparkline (no axes), coloured by direction.
class Sparkline extends StatelessWidget {
  const Sparkline({super.key, required this.values, this.width = 72, this.height = 28});
  final List<num> values;
  final double width;
  final double height;

  @override
  Widget build(BuildContext context) {
    final up = values.length < 2 || values.last >= values.first;
    return ExcludeSemantics(
      child: CustomPaint(size: Size(width, height), painter: _SparkPainter(values, up ? context.ns.up : context.ns.down)),
    );
  }
}

class _SparkPainter extends CustomPainter {
  _SparkPainter(this.values, this.color);
  final List<num> values;
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    if (values.length < 2) return;
    final lo = values.reduce((a, b) => a < b ? a : b).toDouble();
    final hi = values.reduce((a, b) => a > b ? a : b).toDouble();
    final span = hi - lo == 0 ? 1 : hi - lo;
    final path = Path();
    for (var i = 0; i < values.length; i++) {
      final x = size.width * i / (values.length - 1);
      final y = size.height - (values[i] - lo) / span * size.height;
      i == 0 ? path.moveTo(x, y) : path.lineTo(x, y);
    }
    canvas.drawPath(path, Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.5
      ..strokeJoin = StrokeJoin.round);
  }

  @override
  bool shouldRepaint(_SparkPainter old) => old.values != values || old.color != color;
}

/// +1.23% in green / -0.45% in red. Never colour alone: the sign is always shown.
class ChangeText extends StatelessWidget {
  const ChangeText(this.change, {super.key, this.style, this.pill = false});
  final String change;
  final TextStyle? style;
  final bool pill;

  @override
  Widget build(BuildContext context) {
    final n = double.tryParse(change) ?? 0;
    final c = context.ns.change(n);
    final text = Text(Fmt.pct(n), style: (style ?? context.text.bodyMedium)?.copyWith(color: pill ? Colors.white : c, fontWeight: FontWeight.w600, fontFeatures: const [FontFeature.tabularFigures()]));
    if (!pill) return text;
    return Container(
      constraints: const BoxConstraints(minWidth: 72),
      alignment: Alignment.center,
      padding: const EdgeInsets.symmetric(horizontal: NsSpace.s2, vertical: NsSpace.s1),
      decoration: BoxDecoration(color: c, borderRadius: BorderRadius.circular(NsRadius.sm)),
      child: text,
    );
  }
}

/// One row in a market list.
class TickerTile extends StatelessWidget {
  const TickerTile({super.key, required this.pair, required this.ticker, this.onTap, this.favourite, this.onFavourite, this.l10nPriceLabel});
  final Pair pair;
  final Ticker? ticker;
  final VoidCallback? onTap;
  final bool? favourite;
  final VoidCallback? onFavourite;
  final String Function(String pair, String price, String change)? l10nPriceLabel;

  @override
  Widget build(BuildContext context) {
    final t = ticker;
    final quote = pair.quote.value;
    final price = t == null ? '—' : Fmt.price(t.last, quote, decimals: pair.priceDecimals.toInt());
    final label = '${pair.base}/$quote';
    return Semantics(
      button: true,
      label: t == null ? label : context.l10n.priceA11y(label, price, Fmt.pct(t.change24h)),
      excludeSemantics: true,
      onTap: onTap,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: NsSpace.s4, vertical: NsSpace.s3),
          child: Row(children: [
            if (onFavourite != null)
              IconButton(
                visualDensity: VisualDensity.compact,
                tooltip: favourite! ? context.l10n.removeFavourite(label) : context.l10n.addFavourite(label),
                icon: Icon(favourite! ? Icons.star_rounded : Icons.star_outline_rounded, color: favourite! ? context.ns.gold : context.ns.mutedForeground),
                onPressed: onFavourite,
              ),
            AssetIcon(pair.base, size: 32),
            const SizedBox(width: NsSpace.s3),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text.rich(TextSpan(children: [
                  TextSpan(text: pair.base, style: context.text.titleSmall?.copyWith(fontWeight: FontWeight.w600)),
                  TextSpan(text: ' /$quote', style: context.text.bodySmall?.copyWith(color: context.ns.mutedForeground)),
                ])),
                if (t != null)
                  Text(quote == 'INR' ? Fmt.inrCompact(t.volume24h) : '${Fmt.grouped(t.volume24h, 0)} USDT', style: context.text.bodySmall?.copyWith(color: context.ns.mutedForeground)),
              ]),
            ),
            if (t != null) Sparkline(values: t.sparkline),
            const SizedBox(width: NsSpace.s3),
            SizedBox(
              width: 112,
              child: Column(crossAxisAlignment: CrossAxisAlignment.end, children: [
                Text(price, style: context.text.titleSmall?.copyWith(fontFeatures: const [FontFeature.tabularFigures()]), maxLines: 1, overflow: TextOverflow.fade, softWrap: false),
                if (t != null) ChangeText(t.change24h, style: context.text.bodySmall),
              ]),
            ),
          ]),
        ),
      ),
    );
  }
}
