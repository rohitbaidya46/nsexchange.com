import 'package:clock/clock.dart' as clk;
import 'dart:math' as math;

/// Market fixtures and a live price simulation. Port of apps/web/src/mocks/fixtures/market.ts,
/// with the same seeds so both apps show the same mock markets.

const _m32 = 0xFFFFFFFF;

/// Deterministic PRNG (mulberry32), bit-for-bit the same as the web mocks.
double Function() mulberry32(int seed) {
  var a = seed & _m32;
  return () {
    a = (a + 0x6d2b79f5) & _m32;
    var t = a;
    t = ((t ^ (t >> 15)) * (t | 1)) & _m32;
    t = (t ^ ((t + (((t ^ (t >> 7)) * (t | 61)) & _m32)) & _m32)) & _m32;
    return ((t ^ (t >> 14)) & _m32) / 4294967296;
  };
}

int hashStr(String s) {
  var h = 7;
  for (final c in s.codeUnits) {
    h = ((h * 31) + c) & _m32;
  }
  return h;
}

const usdtInr = 89.5;

Map<String, dynamic> _net(String id, String name, Map<String, dynamic> o) => {
      'id': id,
      'name': name,
      'depositEnabled': true,
      'withdrawEnabled': true,
      'confirmations': 12,
      'withdrawFee': '0',
      'minWithdraw': '0',
      'minDeposit': '0',
      'requiresMemo': false,
      'memoLabel': null,
      'addressRegex': null,
      'etaMinutes': 10,
      ...o,
    };

const _evm = r'^0x[a-fA-F0-9]{40}$';
const _tron = r'^T[1-9A-HJ-NP-Za-km-z]{33}$';

class _Seed {
  const _Seed(this.symbol, this.name, this.inr, this.dec, this.qtyDec, this.networks, {this.usdt = false});
  final String symbol;
  final String name;
  final double inr;
  final int dec;
  final int qtyDec;
  final List<Map<String, dynamic>> networks;
  final bool usdt;
}

final _seeds = [
  _Seed('BTC', 'Bitcoin', 8500000, 8, 6, usdt: true, [
    _net('BTC', 'Bitcoin', {'confirmations': 2, 'withdrawFee': '0.0002', 'minWithdraw': '0.0005', 'minDeposit': '0.0001', 'addressRegex': r'^(bc1|[13])[a-zA-HJ-NP-Z0-9]{25,62}$', 'etaMinutes': 30}),
  ]),
  _Seed('ETH', 'Ethereum', 320000, 6, 5, usdt: true, [
    _net('ERC20', 'Ethereum (ERC20)', {'confirmations': 12, 'withdrawFee': '0.0015', 'minWithdraw': '0.005', 'minDeposit': '0.001', 'addressRegex': _evm}),
  ]),
  _Seed('USDT', 'Tether', usdtInr, 2, 2, [
    _net('TRC20', 'Tron (TRC20)', {'confirmations': 20, 'withdrawFee': '1', 'minWithdraw': '10', 'minDeposit': '1', 'addressRegex': _tron, 'etaMinutes': 3}),
    _net('ERC20', 'Ethereum (ERC20)', {'confirmations': 12, 'withdrawFee': '4', 'minWithdraw': '20', 'minDeposit': '5', 'addressRegex': _evm}),
    _net('BEP20', 'BNB Smart Chain (BEP20)', {'confirmations': 15, 'withdrawFee': '0.5', 'minWithdraw': '10', 'minDeposit': '1', 'addressRegex': _evm, 'etaMinutes': 3}),
    _net('POLYGON', 'Polygon PoS', {'confirmations': 128, 'withdrawFee': '0.8', 'minWithdraw': '10', 'minDeposit': '1', 'addressRegex': _evm, 'etaMinutes': 5}),
  ]),
];

final assets = [
  for (final s in _seeds) {'symbol': s.symbol, 'name': s.name, 'displayDecimals': s.dec, 'networks': s.networks},
];

int _priceDecimals(double p) => p >= 1 ? 2 : (p >= 0.01 ? 4 : 6);

String _fix(num n, int d) => n.toStringAsFixed(d);

final pairs = <Map<String, dynamic>>[
  for (final s in _seeds)
    {
      'symbol': '${s.symbol}-INR',
      'base': s.symbol,
      'quote': 'INR',
      'priceDecimals': _priceDecimals(s.inr),
      'qtyDecimals': s.qtyDec,
      'minQty': _fix(1 / math.pow(10, s.qtyDec), s.qtyDec),
      'minNotional': '100',
    },
  for (final s in _seeds.where((s) => s.usdt))
    {
      'symbol': '${s.symbol}-USDT',
      'base': s.symbol,
      'quote': 'USDT',
      'priceDecimals': _priceDecimals(s.inr / usdtInr),
      'qtyDecimals': s.qtyDec,
      'minQty': _fix(1 / math.pow(10, s.qtyDec), s.qtyDec),
      'minNotional': '1',
    },
];

Map<String, dynamic>? pairOf(String symbol) => pairs.where((p) => p['symbol'] == symbol).firstOrNull;

class _Sim {
  _Sim(this.last, this.open24, this.high, this.low, this.vol, this.spark);
  double last, open24, high, low, vol;
  final List<double> spark;
}

/// The simulated market. One instance per mock backend.
class MarketSim {
  MarketSim();

  final _sims = <String, _Sim>{};
  final _rand = mulberry32(42);
  int _bookSeq = 1;
  int _tradeId = 1;

  double _seedFor(Map<String, dynamic> pair) {
    final s = _seeds.firstWhere((x) => x.symbol == pair['base']);
    return pair['quote'] == 'INR' ? s.inr : s.inr / usdtInr;
  }

  _Sim _init(Map<String, dynamic> pair) {
    final r = mulberry32(hashStr(pair['symbol'] as String));
    final base = _seedFor(pair);
    final changePct = (r() - 0.45) * 12;
    final open24 = base / (1 + changePct / 100);
    final walk = <double>[open24];
    for (var i = 1; i < 24; i++) {
      walk.add(walk[i - 1] * (1 + (r() - 0.5) * 0.02));
    }
    final drift = base / walk[23];
    final spark = [for (var i = 0; i < 24; i++) walk[i] * math.pow(drift, i / 23)];
    final volUnits = pair['quote'] == 'INR' ? 5e6 + r() * 5e8 : 5e4 + r() * 5e6;
    return _Sim(
      base,
      open24,
      [...spark, open24].reduce(math.max) * 1.004,
      [...spark, open24].reduce(math.min) * 0.996,
      pair['base'] == 'BTC' ? volUnits * 8 : volUnits,
      spark,
    );
  }

  _Sim _sim(String symbol) => _sims.putIfAbsent(symbol, () {
        final pair = pairOf(symbol);
        if (pair == null) throw ArgumentError('unknown pair $symbol');
        return _init(pair);
      });

  /// Advance every pair one small random step.
  void step() {
    for (final pair in pairs) {
      final s = _sim(pair['symbol'] as String);
      s.last = s.last * (1 + (_rand() - 0.5) * 0.0016);
      s.high = math.max(s.high, s.last);
      s.low = math.min(s.low, s.last);
      s.vol += s.last * _rand() * (pair['quote'] == 'INR' ? 0.02 : 0.5);
      s.spark[s.spark.length - 1] = s.last;
    }
  }

  Map<String, dynamic> ticker(String symbol) {
    final pair = pairOf(symbol)!;
    final s = _sim(symbol);
    final d = pair['priceDecimals'] as int;
    return {
      'symbol': symbol,
      'last': _fix(s.last, d),
      'change24h': _fix((s.last - s.open24) / s.open24 * 100, 2),
      'high24h': _fix(s.high, d),
      'low24h': _fix(s.low, d),
      'volume24h': _fix(s.vol, 2),
      'sparkline': [for (final v in s.spark) double.parse(v.toStringAsPrecision(6))],
    };
  }

  List<Map<String, dynamic>> tickers() => [for (final p in pairs) ticker(p['symbol'] as String)];

  double last(String symbol) => _sim(symbol).last;

  double inrPrice(String asset) {
    if (asset == 'INR') return 1;
    return pairOf('$asset-INR') == null ? 0 : last('$asset-INR');
  }

  Map<String, dynamic> book(String symbol, {int depth = 16}) {
    final pair = pairOf(symbol)!;
    final pd = pair['priceDecimals'] as int;
    final qd = pair['qtyDecimals'] as int;
    final mid = last(symbol);
    final tick = math.max(math.pow(10, -pd).toDouble(), mid * 0.0002);
    final r = mulberry32(hashStr(symbol) + clk.clock.now().millisecondsSinceEpoch ~/ 1000);
    final qtyBase = (pair['quote'] == 'INR' ? 150000 : 1500) / mid;
    List<String> lvl(int i, int side) => [
          _fix(mid + side * tick * (i + 0.5 + r() * 0.4), pd),
          _fix(math.max(math.pow(10, -qd).toDouble(), qtyBase * (0.2 + r() * 3) * (1 + i * 0.15)), qd),
        ];
    return {
      'symbol': symbol,
      'bids': [for (var i = 0; i < depth; i++) lvl(i, -1)],
      'asks': [for (var i = 0; i < depth; i++) lvl(i, 1)],
      'seq': _bookSeq++,
    };
  }

  List<Map<String, dynamic>> trades(String symbol, int n) {
    final pair = pairOf(symbol)!;
    final mid = last(symbol);
    final qtyBase = (pair['quote'] == 'INR' ? 40000 : 400) / mid;
    final now = clk.clock.now().toUtc();
    final qd = pair['qtyDecimals'] as int;
    return [
      for (var i = 0; i < n; i++)
        {
          'id': '${_tradeId++}',
          'price': _fix(mid * (1 + (_rand() - 0.5) * 0.0008), pair['priceDecimals'] as int),
          'qty': _fix(math.max(math.pow(10, -qd).toDouble(), qtyBase * _rand() * 2), qd),
          'side': _rand() > 0.5 ? 'buy' : 'sell',
          'ts': now.subtract(Duration(milliseconds: i * 2300)).toIso8601String(),
        },
    ];
  }

  static const intervalSec = {'1m': 60, '5m': 300, '15m': 900, '1h': 3600, '4h': 14400, '1D': 86400};

  List<Map<String, dynamic>> candles(String symbol, String interval, {int count = 300}) {
    final step = intervalSec[interval] ?? 3600;
    final r = mulberry32(hashStr(symbol + interval));
    final end = clk.clock.now().millisecondsSinceEpoch ~/ 1000 ~/ step * step;
    final vol = switch (interval) { '1D' => 0.035, '4h' => 0.015, '1h' => 0.008, _ => 0.003 };
    final closes = <double>[last(symbol)];
    for (var i = 1; i < count; i++) {
      closes.add(closes[i - 1] / (1 + (r() - 0.5) * 2 * vol));
    }
    final rev = closes.reversed.toList();
    return [
      for (var i = 0; i < count; i++)
        () {
          final close = rev[i];
          final open = i == 0 ? close * (1 + (r() - 0.5) * vol) : rev[i - 1];
          final high = math.max(open, close) * (1 + r() * vol * 0.6);
          final low = math.min(open, close) * (1 - r() * vol * 0.6);
          return {'time': end - (count - 1 - i) * step, 'open': open, 'high': high, 'low': low, 'close': close, 'volume': (r() * 1000).round() / 10};
        }(),
    ];
  }
}
