import 'dart:math' as math;

import '../../api/generated/models.g.dart';

/// Fee and tax estimate for a spot order. Mirrors the server's calculation:
/// fee = notional × taker rate, GST = 18% of the fee, TDS = 1% of the sale value (sells only).
class OrderEstimate {
  const OrderEstimate({required this.notional, required this.fee, required this.gst, required this.tds});
  final double notional;
  final double fee;
  final double gst;
  final double tds;

  /// Quote currency spent on a buy.
  double get spend => notional + fee + gst;

  /// Quote currency received on a sell.
  double get receive => math.max(0, notional - fee - gst - tds);
}

OrderEstimate estimateOrder({required Side side, required double qty, required double price, required double takerRate, required double gstRate, required double tdsRate}) {
  final notional = qty * price;
  final fee = notional * takerRate;
  return OrderEstimate(notional: notional, fee: fee, gst: fee * gstRate, tds: side == Side.sell ? notional * tdsRate : 0);
}

/// The taker fee rate for the user's tier (the conservative estimate before the order matches).
double takerRate(FeeSchedule? fees) {
  if (fees == null) return 0.0025;
  final tier = fees.tiers.where((t) => t.tier == fees.userTier).firstOrNull ?? fees.tiers.firstOrNull;
  return double.tryParse(tier?.taker ?? '') ?? 0.0025;
}

/// Quantity for "pct% of my balance". Buys keep room for the fee and GST.
double qtyForPercent({required Side side, required double available, required double? price, required double pct, required double takerRate, required double gstRate}) {
  final frac = pct / 100;
  if (side == Side.sell) return available * frac;
  if (price == null || price <= 0) return 0;
  return available * frac / (price * (1 + takerRate * (1 + gstRate)));
}

double floorTo(double v, int decimals) {
  final f = math.pow(10, decimals);
  return (v * f).floorToDouble() / f;
}

/// Running totals of quantity down the book, for depth shading.
List<double> cumulative(List<BookLevel> levels) {
  var sum = 0.0;
  return [for (final l in levels) sum += double.tryParse(l.qty) ?? 0];
}
