import 'package:intl/intl.dart';

/// Indian number formatting (₹1,00,000.00), per-asset precision, IST timestamps
/// and masking. Mirrors apps/web/src/lib/format.ts and mask.ts.
abstract final class Fmt {
  static const assetDecimals = {'INR': 2, 'USDT': 2, 'USDC': 2, 'BTC': 8, 'ETH': 6, 'SOL': 4, 'XRP': 2, 'DOGE': 2, 'ADA': 2, 'DOT': 3, 'LTC': 5};

  static int decimalsOf(String asset, [int? override]) => override ?? assetDecimals[asset.toUpperCase()] ?? 6;

  static num? _num(Object? v) => switch (v) {
        null => null,
        num n => n.isFinite ? n : null,
        String s when s.trim().isEmpty => null,
        String s => num.tryParse(s.trim()),
        _ => null,
      };

  static final Map<int, NumberFormat> _grouped = {};

  /// 1,23,45,678.90 (lakh/crore grouping) with exactly [decimals] places.
  static String grouped(Object? value, int decimals) {
    final n = _num(value);
    if (n == null) return '—';
    final f = _grouped.putIfAbsent(decimals, () => NumberFormat('#,##,##0${decimals > 0 ? '.${'0' * decimals}' : ''}', 'en_IN'));
    return f.format(n);
  }

  /// ₹1,00,000.00
  static String inr(Object? value, {int decimals = 2}) {
    final n = _num(value);
    if (n == null) return '—';
    return '${n < 0 ? '-' : ''}₹${grouped(n.abs(), decimals)}';
  }

  /// INR prices: small prices need more decimals.
  static String inrPrice(Object? value) {
    final n = _num(value);
    if (n == null) return '—';
    final abs = n.abs();
    return inr(n, decimals: abs >= 1 ? 2 : (abs >= 0.01 ? 4 : 8));
  }

  /// ₹1.2 Cr / ₹45.6 L for volumes.
  static String inrCompact(Object? value) {
    final n = _num(value);
    if (n == null) return '—';
    final abs = n.abs();
    final sign = n < 0 ? '-' : '';
    String trim(num x) => NumberFormat('#,##,##0.##', 'en_IN').format(x);
    if (abs >= 1e7) return '$sign₹${trim(abs / 1e7)} Cr';
    if (abs >= 1e5) return '$sign₹${trim(abs / 1e5)} L';
    return inr(n, decimals: abs >= 1000 ? 0 : 2);
  }

  /// 0.04210000 BTC
  static String asset(Object? value, String asset, {int? decimals, bool symbol = true}) {
    final n = _num(value);
    if (n == null) return '—';
    if (asset == 'INR') return inr(n);
    final s = grouped(n, decimalsOf(asset, decimals));
    return symbol ? '$s $asset' : s;
  }

  /// A price in the quote currency of a pair (INR or USDT).
  static String price(Object? value, String quote, {int? decimals}) {
    final n = _num(value);
    if (n == null) return '—';
    if (quote == 'INR') return decimals == null ? inrPrice(n) : inr(n, decimals: decimals);
    return grouped(n, decimals ?? (n.abs() >= 1 ? 2 : 6));
  }

  /// +2.35% / -0.12%
  static String pct(Object? value, {int decimals = 2, bool sign = true}) {
    final n = _num(value);
    if (n == null) return '—';
    final s = n.toStringAsFixed(decimals);
    return '${sign && n > 0 ? '+' : ''}$s%';
  }

  // ---------------------------------------------------------------- time (always IST)

  static const ist = Duration(hours: 5, minutes: 30);

  /// Wall-clock time in India for an instant.
  static DateTime toIst(DateTime t) => t.toUtc().add(ist);

  static DateTime? _date(Object? v) => switch (v) {
        DateTime d => d,
        String s => DateTime.tryParse(s),
        _ => null,
      };

  /// 23 Dec 2026, 4:05 pm IST
  static String dateTime(Object? value, {String locale = 'en_IN'}) {
    final d = _date(value);
    if (d == null) return '—';
    return '${DateFormat('d MMM yyyy, h:mm a', locale).format(toIst(d))} IST';
  }

  /// 23 Dec 2026
  static String date(Object? value, {String locale = 'en_IN'}) {
    final d = _date(value);
    if (d == null) return '—';
    return DateFormat('d MMM yyyy', locale).format(toIst(d));
  }

  /// 4:05:12 pm
  static String time(Object? value, {bool seconds = false, String locale = 'en_IN'}) {
    final d = _date(value);
    if (d == null) return '—';
    return DateFormat(seconds ? 'h:mm:ss a' : 'h:mm a', locale).format(toIst(d));
  }

  /// 02:05 (mm:ss) for countdowns.
  static String mmss(Duration d) {
    final s = d.isNegative ? 0 : d.inSeconds;
    return '${(s ~/ 60).toString().padLeft(2, '0')}:${(s % 60).toString().padLeft(2, '0')}';
  }

  // ---------------------------------------------------------------- masking

  /// Mask all but the last 4 characters: ••••••234F
  static String maskLast4(String? value, {String mask = '•'}) {
    if (value == null || value.isEmpty) return '';
    final clean = value.replaceAll(RegExp(r'[^0-9a-zA-Z]'), '');
    if (clean.length <= 4) return mask * (clean.length - 1).clamp(0, 99) + clean.substring(clean.length - 1);
    return mask * (clean.length - 4) + clean.substring(clean.length - 4);
  }

  /// XXXX XXXX 9012
  static String maskAadhaar(String? value) =>
      maskLast4(value, mask: 'X').replaceAllMapped(RegExp(r'(.{4})(?=.)'), (m) => '${m[1]} ');

  static String maskEmail(String? email) {
    if (email == null || email.isEmpty) return '';
    final at = email.indexOf('@');
    if (at < 0) return maskLast4(email);
    final user = email.substring(0, at);
    final visible = user.substring(0, user.length < 2 ? user.length : 2);
    return '$visible${'•' * (user.length - visible.length).clamp(1, 99)}${email.substring(at)}';
  }

  static String maskPhone(String? phone) {
    if (phone == null || phone.isEmpty) return '';
    final digits = phone.replaceAll(RegExp(r'\D'), '');
    final local = digits.length > 10 ? digits.substring(digits.length - 10) : digits;
    if (local.length < 4) return local;
    return '+91 ${'•' * (local.length - 4)}${local.substring(local.length - 4)}';
  }

  /// Bank account: ••••4321
  static String account(String last4) => '••••$last4';

  /// 0x12ab…9f3c
  static String shortAddress(String addr, {int head = 6, int tail = 4}) =>
      addr.length <= head + tail + 1 ? addr : '${addr.substring(0, head)}…${addr.substring(addr.length - tail)}';
}
