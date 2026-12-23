import 'dart:math' as math;

import 'package:flutter_test/flutter_test.dart';
import 'package:ns_exchange/api/generated/models.g.dart';
import 'package:ns_exchange/api/ws_client.dart';
import 'package:ns_exchange/app.dart' show compareVersions;
import 'package:ns_exchange/core/format.dart';
import 'package:ns_exchange/core/validators.dart';
import 'package:ns_exchange/features/history/history_screen.dart' show financialYears;
import 'package:ns_exchange/features/kyc/kyc_screen.dart';
import 'package:ns_exchange/features/markets/markets_screen.dart';
import 'package:ns_exchange/features/trade/order_math.dart';
import 'package:ns_exchange/router.dart';

User user({bool twoFa = true, bool beta = false}) => User(
      id: 'usr_1',
      name: 'Asha',
      email: 'a@b.in',
      mobile: null,
      twoFactorEnabled: twoFa,
      kycStatus: KycStatus.approved,
      betaAccess: beta,
      otcAccess: OtcAccess.none,
      createdAt: '2026-01-01T00:00:00Z',
    );

void main() {
  group('router redirects', () {
    String? go(String loc, {bool cs = false, User? u, bool loading = false, String? full}) =>
        redirectFor(loc: loc, fullUri: full ?? loc, loading: loading, comingSoon: cs, user: u);

    test('splash while the session loads', () {
      expect(go('/home', loading: true), '/splash');
      expect(go('/splash', loading: true), isNull);
    });
    test('coming soon gates everything except the gate, beta login and allowed legal pages', () {
      expect(go('/home', cs: true), '/coming-soon');
      expect(go('/trade/BTC-INR', cs: true), '/coming-soon');
      expect(go('/coming-soon', cs: true), isNull);
      expect(go('/beta-login', cs: true), isNull);
      expect(go('/legal/privacy', cs: true), isNull);
    });
    test('beta users pass the gate', () {
      expect(go('/coming-soon', cs: true, u: user(beta: true)), '/home');
      expect(go('/wallet', cs: true, u: user(beta: true)), isNull);
    });
    test('signed-in users without 2FA must set it up', () {
      expect(go('/wallet', u: user(twoFa: false)), '/auth/2fa-setup');
      expect(go('/auth/2fa-setup', u: user(twoFa: false)), isNull);
    });
    test('private pages send guests to login with a return path', () {
      expect(go('/wallet'), '/login?from=%2Fwallet');
      expect(go('/p2p/orders/p2po_1'), startsWith('/login'));
      expect(go('/markets'), isNull);
    });
    test('login returns to a safe "from" only', () {
      expect(go('/login', u: user(), full: '/login?from=/wallet'), '/wallet');
      expect(go('/login', u: user(), full: '/login?from=//evil.example'), '/home');
    });
  });

  group('market list', () {
    Pair p(String base, String quote) => Pair.fromJson({
          'symbol': '$base-$quote',
          'base': base,
          'quote': quote,
          'priceDecimals': 2,
          'qtyDecimals': 6,
          'minQty': '0.0001',
          'minNotional': '100',
          'status': 'trading',
        });
    Ticker t(String sym, String last, String chg, String vol) =>
        Ticker.fromJson({'symbol': sym, 'last': last, 'change24h': chg, 'high24h': last, 'low24h': last, 'volume24h': vol, 'sparkline': <num>[]});
    final pairs = [p('BTC', 'INR'), p('ETH', 'INR'), p('SOL', 'INR'), p('BTC', 'USDT')];
    final tickers = {
      'BTC-INR': t('BTC-INR', '8000000', '1.2', '100'),
      'ETH-INR': t('ETH-INR', '300000', '-3.5', '300'),
      'SOL-INR': t('SOL-INR', '15000', '6.1', '200'),
    };

    test('filters by quote, favourites and search', () {
      expect(filterPairs(pairs, tickers, quote: 'INR').length, 3);
      expect(filterPairs(pairs, tickers, quote: 'USDT').single.symbol, 'BTC-USDT');
      expect(filterPairs(pairs, tickers, only: {'ETH-INR'}).single.symbol, 'ETH-INR');
      expect(filterPairs(pairs, tickers, query: 'sol').single.symbol, 'SOL-INR');
    });
    test('sorts by volume, change and price', () {
      expect(filterPairs(pairs, tickers, quote: 'INR').map((x) => x.base), ['ETH', 'SOL', 'BTC']);
      expect(filterPairs(pairs, tickers, quote: 'INR', sort: MarketSort.change).first.base, 'SOL');
      expect(filterPairs(pairs, tickers, quote: 'INR', sort: MarketSort.change, desc: false).first.base, 'ETH');
      expect(filterPairs(pairs, tickers, quote: 'INR', sort: MarketSort.price).first.base, 'BTC');
      expect(filterPairs(pairs, tickers, quote: 'INR', sort: MarketSort.name).map((x) => x.base), ['BTC', 'ETH', 'SOL']);
    });
  });

  group('order maths', () {
    test('buy: spend = notional + fee + 18% GST, no TDS', () {
      final e = estimateOrder(side: Side.buy, qty: 0.01, price: 8000000, takerRate: 0.0025, gstRate: 0.18, tdsRate: 0.01);
      expect(e.notional, closeTo(80000, 1e-6));
      expect(e.fee, closeTo(200, 1e-6));
      expect(e.gst, closeTo(36, 1e-6));
      expect(e.tds, 0);
      expect(e.spend, closeTo(80236, 1e-6));
    });
    test('sell: 1% TDS on the sale value', () {
      final e = estimateOrder(side: Side.sell, qty: 0.01, price: 8000000, takerRate: 0.0025, gstRate: 0.18, tdsRate: 0.01);
      expect(e.tds, closeTo(800, 1e-6));
      expect(e.receive, closeTo(80000 - 200 - 36 - 800, 1e-6));
    });
    test('100% buy leaves room for fees', () {
      final q = qtyForPercent(side: Side.buy, available: 80236, price: 8000000, pct: 100, takerRate: 0.0025, gstRate: 0.18);
      expect(q, closeTo(0.01, 1e-9));
      expect(qtyForPercent(side: Side.sell, available: 2, price: null, pct: 25, takerRate: 0, gstRate: 0), 0.5);
      expect(qtyForPercent(side: Side.buy, available: 2, price: null, pct: 25, takerRate: 0, gstRate: 0), 0);
    });
    test('floor and cumulative depth', () {
      expect(floorTo(1.23999, 2), 1.23);
      expect(cumulative([const BookLevel('1', '0.5'), const BookLevel('1', '1.5')]), [0.5, 2.0]);
    });
  });

  group('formatting', () {
    test('Indian grouping', () {
      expect(Fmt.inr(12345678.5), '₹1,23,45,678.50');
      expect(Fmt.inr('200000', decimals: 0), '₹2,00,000');
    });
    test('masking keeps only the last 4', () {
      expect(Fmt.maskLast4('ABCDE1234F'), '••••••234F');
      expect(Fmt.maskAadhaar('123456789012'), 'XXXX XXXX 9012');
      expect(Fmt.maskPhone('+919876543210'), '+91 ••••••3210');
      expect(Fmt.account('4321'), '••••4321');
      expect(Fmt.maskEmail('asha@example.com'), 'as••@example.com');
    });
    test('times are shown in IST', () {
      expect(Fmt.toIst(DateTime.utc(2027, 2, 19, 4, 30)).hour, 10);
      expect(Fmt.mmss(const Duration(seconds: 125)), '02:05');
      expect(Fmt.mmss(const Duration(seconds: -3)), '00:00');
    });
  });

  group('validators', () {
    test('identifiers', () {
      expect(Validators.identifier('98765 43210'), '+919876543210');
      expect(Validators.identifier('+91 98765-43210'), '+919876543210');
      expect(Validators.identifier('12345'), isNull);
      expect(Validators.identifier('A@B.IN'), 'a@b.in');
    });
    test('password, codes, amounts, IDs', () {
      expect(Validators.password('Demo@12345'), isTrue);
      expect(Validators.password('demo12345!'), isFalse);
      expect(Validators.code6('123456'), isTrue);
      expect(Validators.code6('12345'), isFalse);
      expect(Validators.amount('0.5'), isTrue);
      expect(Validators.amount('0'), isFalse);
      expect(Validators.panRe.hasMatch('ABCDE1234F'), isTrue);
      expect(Validators.ifscRe.hasMatch('HDFC0001234'), isTrue);
      expect(Validators.upiRe.hasMatch('asha@okhdfc'), isTrue);
      expect(Validators.utrRe.hasMatch('123456789012'), isTrue);
    });
  });

  group('misc', () {
    test('websocket backoff grows to 30 s with jitter', () {
      final s = MarketSocket(url: 'ws://x', connector: (_) => throw UnimplementedError(), random: math.Random(1));
      for (var i = 0; i < 12; i++) {
        final ms = s.backoff(i).inMilliseconds;
        expect(ms, lessThanOrEqualTo(30000 * 1.25));
        expect(ms, greaterThanOrEqualTo((i == 0 ? 500 : 1000) * 0.75));
      }
      expect(s.backoff(10).inMilliseconds, greaterThanOrEqualTo(30000 * 0.75));
    });
    test('version compare', () {
      expect(compareVersions('1.0.0', '1.0.1'), lessThan(0));
      expect(compareVersions('1.10.0', '1.9.9'), greaterThan(0));
      expect(compareVersions('1.0', '1.0.0'), 0);
    });
    test('financial years run April to March in IST', () {
      expect(financialYears(DateTime.utc(2027, 3, 31, 12)).first, '2026-27');
      expect(financialYears(DateTime.utc(2027, 4, 1, 12)).first, '2027-28');
    });
    test('KYC age and step order', () {
      expect(isAdult(DateTime(2008, 12, 23), DateTime(2026, 12, 23)), isTrue);
      expect(isAdult(DateTime(2008, 12, 24), DateTime(2026, 12, 23)), isFalse);
      const s = KycStateSteps(pan: true, secondId: true, selfie: false, location: false, profile: true, bank: false);
      expect(firstOpenStep(s), KycStep.selfie);
    });
  });
}
