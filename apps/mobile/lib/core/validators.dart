/// Client-side checks, kept in step with apps/web/src/features/auth/schemas.ts and
/// coming-soon/waitlistSchema.ts. The server validates again; these are for fast feedback.
abstract final class Validators {
  static final nameRe = RegExp(r"^[\p{L}][\p{L}\p{M} .'-]*$", unicode: true);
  static final emailRe = RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]{2,}$');
  static final inMobileRe = RegExp(r'^[6-9]\d{9}$');
  static final upiRe = RegExp(r'^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$');
  static final ifscRe = RegExp(r'^[A-Z]{4}0[A-Z0-9]{6}$');
  static final panRe = RegExp(r'^[A-Z]{5}[0-9]{4}[A-Z]$');
  static final utrRe = RegExp(r'^[A-Za-z0-9]{12,22}$');

  /// "98765 43210", "+91 98765-43210", "09876543210" → "9876543210".
  static String normaliseMobile(String input) {
    var d = input.replaceAll(RegExp(r'[\s\-()]'), '');
    if (d.startsWith('+91')) {
      d = d.substring(3);
    } else if (d.length == 12 && d.startsWith('91')) {
      d = d.substring(2);
    } else if (d.length == 11 && d.startsWith('0')) {
      d = d.substring(1);
    }
    return d;
  }

  static bool name(String v) {
    final t = v.trim();
    return t.length >= 2 && t.length <= 80 && nameRe.hasMatch(t);
  }

  static bool email(String v) => v.trim().length <= 254 && emailRe.hasMatch(v.trim());

  static bool mobile(String v) => inMobileRe.hasMatch(normaliseMobile(v));

  /// Email (lowercased) or +91 mobile, or null when neither.
  static String? identifier(String v) {
    final t = v.trim();
    if (t.contains('@')) return email(t) ? t.toLowerCase() : null;
    final m = normaliseMobile(t);
    return inMobileRe.hasMatch(m) ? '+91$m' : null;
  }

  static bool password(String p) =>
      p.length >= 10 && p.length <= 128 && RegExp('[a-z]').hasMatch(p) && RegExp('[A-Z]').hasMatch(p) && RegExp(r'\d').hasMatch(p) && RegExp('[^A-Za-z0-9]').hasMatch(p);

  static bool code6(String v) => RegExp(r'^\d{6}$').hasMatch(v.trim());

  /// Positive decimal with at most [decimals] places.
  static bool amount(String v, {int decimals = 8}) => RegExp('^\\d+(\\.\\d{1,$decimals})?\$').hasMatch(v.trim()) && (double.tryParse(v) ?? 0) > 0;
}
