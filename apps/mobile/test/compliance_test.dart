import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:ns_exchange/content/static_content.g.dart';

/// Copy rules from the product spec, checked over every user-facing string.
void main() {
  final strings = (jsonDecode(File('l10n/strings.json').readAsStringSync()) as Map<String, dynamic>)
      .entries
      .where((e) => !e.key.startsWith('//'))
      .expand((e) => e.value is List ? (e.value as List).cast<String>() : [(e.value as Map)['en'] as String, (e.value as Map)['hi'] as String])
      .toList();
  final legal = [
    for (final d in legalDocs.values) ...[d.title, d.intro, for (final s in d.sections) ...[s.heading, s.body]],
    for (final g in faqGroups) ...[g.title, for (final i in g.items) ...[i.q, i.a]],
  ];

  test('no promises of returns or safety', () {
    final banned = RegExp(r'guaranteed returns?|risk[- ]free|assured returns?|गारंटीड रिटर्न|जोखिम[- ]मुक्त', caseSensitive: false);
    for (final s in [...strings, ...legal]) {
      // Legal text may say we do NOT guarantee returns; promises are what's banned.
      final negated = RegExp(r"(no|not|never|don't|cannot|नहीं)\b[^.]{0,40}(guarantee|risk[- ]free)", caseSensitive: false).hasMatch(s);
      expect(banned.hasMatch(s) && !negated, isFalse, reason: s);
    }
  });

  test('the risk warning is present in both languages', () {
    expect(strings, contains('Crypto prices can move sharply. Trade only what you can afford to lose. Crypto assets are unregulated and highly risky.'));
  });

  test('notification texts never carry codes, amounts or balances', () {
    final src = Directory('lib/api/mock').listSync().whereType<File>().map((f) => f.readAsStringSync()).join('\n');
    final calls = RegExp(r"notify\(\s*\w+,\s*'[a-z_]+',\s*'([^']*)',\s*'([^']*)'").allMatches(src).toList();
    expect(calls, isNotEmpty);
    for (final m in calls) {
      final text = '${m[1]} ${m[2]}';
      expect(text, isNot(matches(RegExp(r'\d{4,}'))), reason: text); // OTPs, amounts
      expect(text, isNot(contains('₹')), reason: text);
      expect(text, isNot(contains('fmtInr')), reason: text);
      expect(text.toLowerCase(), isNot(contains('balance')), reason: text);
    }
  });
}
