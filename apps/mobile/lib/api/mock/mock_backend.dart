import 'package:clock/clock.dart' as clk;
import 'dart:async';
import 'dart:convert';
import 'dart:math' as math;
import 'dart:typed_data';

import 'fixtures_content.dart' as content;
import 'fixtures_market.dart';
import 'fixtures_p2p.dart';

part 'handlers_auth.dart';
part 'handlers_kyc.dart';
part 'handlers_trading.dart';
part 'handlers_products.dart';
part 'handlers_account.dart';

/// In-app mock of the NS Exchange API, so the app runs with no backend.
/// Port of the web MSW handlers (apps/web/src/mocks) with the same demo data:
///   demo@nsexchange.test / Demo@12345, OTP and authenticator code 123456, beta invite BETA-2027.
/// State lives in memory and resets when the app restarts.
class MockBackend {
  MockBackend({
    this.latency = const Duration(milliseconds: 250),
    this.comingSoon = false,
    DateTime? launchAt,
    DateTime Function()? clock,
    this.simDelay = const Duration(seconds: 3),
  })  : launchAt = launchAt ?? DateTime.parse('2027-02-19T10:00:00+05:30'),
        _clock = clock ?? clk.clock.now {
    _db = _Db.initial(this);
    _registerAuth();
    _registerKyc();
    _registerTrading();
    _registerProducts();
    _registerAccount();
  }

  static const demoOtp = '123456';
  static const demoTotp = '123456';
  static const betaInvite = 'BETA-2027';
  static const demoEmail = 'demo@nsexchange.test';
  static const demoPassword = 'Demo@12345';

  final Duration latency;
  final Duration simDelay;

  /// Remote config values served at /config.
  bool comingSoon;
  DateTime launchAt;

  final DateTime Function() _clock;
  DateTime now() => _clock().toUtc();
  String nowIso() => now().toIso8601String();

  final market = MarketSim();
  late final _Db _db;
  final _routes = <_Route>[];
  final _rng = math.Random();

  /// Order updates for the WebSocket "orders" channel.
  final _orderEvents = StreamController<Map<String, dynamic>>.broadcast();
  Stream<Map<String, dynamic>> get orderEvents => _orderEvents.stream;

  String newId(String prefix) => '${prefix}_${List.generate(8, (_) => 'abcdefghijklmnopqrstuvwxyz0123456789'[_rng.nextInt(36)]).join()}';

  void _on(String method, String pattern, _Handler h) => _routes.add(_Route(method, pattern.split('/').where((s) => s.isNotEmpty).toList(), h));

  Future<MockResponse> handle(MockRequest r) async {
    if (latency > Duration.zero) await Future<void>.delayed(latency);
    final segs = r.path.split('/').where((s) => s.isNotEmpty).map(Uri.decodeComponent).toList();
    for (final route in _routes) {
      if (route.method != r.method) continue;
      final params = route.match(segs);
      if (params == null) continue;
      try {
        return await route.handler(_Ctx(this, r, params));
      } on MockError catch (e) {
        return MockResponse(e.status, {
          'code': e.code,
          'message': e.message,
          if (e.fieldErrors != null) 'fieldErrors': e.fieldErrors,
          if (e.retryAfterSec != null) 'retryAfterSec': e.retryAfterSec,
        });
      }
    }
    return const MockResponse(404, {'code': 'not_found', 'message': 'No mock for this endpoint.'});
  }

  // ---------------------------------------------------------------- helpers shared by handlers

  MockUser? userForToken(String? token) {
    if (token == null) return null;
    final s = _db.accessTokens[token];
    if (s == null || now().isAfter(s.expires)) return null;
    return _db.users.where((u) => u.id == s.userId).firstOrNull;
  }

  Map<String, dynamic> issueTokens(MockUser u) {
    final access = newId('acc');
    final refresh = newId('ref');
    final expires = now().add(const Duration(minutes: 15));
    _db.accessTokens[access] = (userId: u.id, expires: expires);
    _db.refreshTokens[refresh] = u.id;
    return {'accessToken': access, 'refreshToken': refresh, 'accessExpiresAt': expires.toIso8601String()};
  }

  void requireKyc(MockUser u) {
    if (u.kyc['status'] != 'approved') throw const MockError(403, 'kyc_required', 'Complete KYC to use this feature.');
  }

  void _requireReauth(_Ctx c) {
    if (!_db.reauthTokens.contains(c.req.reauthToken)) throw const MockError(403, 'reauth_required', 'Please confirm with 2FA.');
  }

  int decOf(String asset) => asset == 'INR' ? 2 : (assets.where((a) => a['symbol'] == asset).firstOrNull?['displayDecimals'] as int? ?? 8);

  Map<String, dynamic> bal(MockUser u, String asset) {
    final found = u.balances.where((b) => b['asset'] == asset).firstOrNull;
    if (found != null) return found;
    final b = {'asset': asset, 'available': '0', 'inEscrow': '0', 'inOrders': '0', 'inrValue': '0'};
    u.balances.add(b);
    return b;
  }

  double num_(Object? v) => v is num ? v.toDouble() : double.tryParse('${v ?? ''}') ?? double.nan;

  void add(MockUser u, String asset, String field, double delta) {
    final b = bal(u, asset);
    b[field] = math.max(0.0, num_(b[field]) + delta).toStringAsFixed(decOf(asset));
  }

  double available(MockUser u, String asset) => num_(bal(u, asset)['available']);

  MockResponse page(List<Map<String, dynamic>> items) => MockResponse(200, {'items': items, 'nextCursor': null, 'total': items.length});

  List<Map<String, dynamic>> inRange(List<Map<String, dynamic>> items, Map<String, String> q) {
    final from = q['from'] == null ? null : DateTime.tryParse(q['from']!);
    final to = q['to'] == null ? null : DateTime.tryParse(q['to']!)?.add(const Duration(days: 1));
    return items.where((i) {
      final t = DateTime.tryParse('${i['ts'] ?? i['createdAt'] ?? ''}');
      if (t == null) return true;
      return (from == null || !t.isBefore(from)) && (to == null || t.isBefore(to));
    }).toList();
  }

  /// Feed item, also the push text. Like the real server: never OTPs, amounts or balances,
  /// because pushes show on the lock screen (checked in test/compliance_test.dart).
  void notify(MockUser u, String type, String title, String body, {String? link}) {
    u.notificationsFeed.insert(0, {'id': newId('ntf'), 'type': type, 'title': title, 'body': body, 'link': link, 'read': false, 'at': nowIso()});
  }

  void emitOrder(Map<String, dynamic> order) => _orderEvents.add(Map.of(order));

  String fmtInr(num n) {
    final s = n.toStringAsFixed(0);
    if (s.length <= 3) return '₹$s';
    final last3 = s.substring(s.length - 3);
    var rest = s.substring(0, s.length - 3);
    final parts = <String>[];
    while (rest.length > 2) {
      parts.insert(0, rest.substring(rest.length - 2));
      rest = rest.substring(0, rest.length - 2);
    }
    if (rest.isNotEmpty) parts.insert(0, rest);
    return '₹${parts.join(',')},$last3';
  }
}

// ------------------------------------------------------------------ plumbing

typedef _Handler = FutureOr<MockResponse> Function(_Ctx c);

class _Route {
  _Route(this.method, this.segs, this.handler);
  final String method;
  final List<String> segs;
  final _Handler handler;

  Map<String, String>? match(List<String> path) {
    if (path.length != segs.length) return null;
    final params = <String, String>{};
    for (var i = 0; i < segs.length; i++) {
      if (segs[i].startsWith(':')) {
        params[segs[i].substring(1)] = path[i];
      } else if (segs[i] != path[i]) {
        return null;
      }
    }
    return params;
  }
}

class _Ctx {
  _Ctx(this.b, this.req, this.params);
  final MockBackend b;
  final MockRequest req;
  final Map<String, String> params;

  Map<String, dynamic> get body => req.body is Map<String, dynamic> ? req.body as Map<String, dynamic> : const {};
  MockForm? get form => req.body is MockForm ? req.body as MockForm : null;
  String? q(String name) => req.query[name];
  String p(String name) => params[name]!;

  MockUser get user => b.userForToken(req.token) ?? (throw const MockError(401, 'unauthenticated', 'Please log in.'));
}

class MockRequest {
  const MockRequest({required this.method, required this.path, this.query = const {}, this.body, this.token, this.reauthToken});
  final String method;
  final String path;
  final Map<String, String> query;
  final Object? body;
  final String? token;
  final String? reauthToken;
}

class MockResponse {
  const MockResponse(this.status, [this.data, this.bytes, this.contentType]);
  final int status;
  final Object? data;
  final Uint8List? bytes;
  final String? contentType;

  static const noContent = MockResponse(204);
}

class MockForm {
  const MockForm({this.fields = const {}, this.files = const []});
  final Map<String, String> fields;
  final List<MockFile> files;
}

class MockFile {
  const MockFile(this.field, this.name, this.length);
  final String field;
  final String name;
  final int length;
}

class MockError implements Exception {
  const MockError(this.status, this.code, this.message, {this.fieldErrors, this.retryAfterSec});
  final int status;
  final String code;
  final String message;
  final Map<String, String>? fieldErrors;
  final int? retryAfterSec;
}

/// A mock account with everything the API exposes about it.
class MockUser {
  MockUser({
    required this.id,
    required this.name,
    required this.email,
    required this.mobile,
    required this.password,
    required this.twoFactorEnabled,
    required this.createdAt,
    required this.kyc,
    required this.balances,
    this.betaAccess = false,
    this.otcAccess = 'none',
  });

  final String id;
  String? name;
  String? email;
  String? mobile;
  String password;
  bool twoFactorEnabled;
  bool betaAccess;
  String otcAccess;
  final String createdAt;
  Map<String, dynamic> kyc;
  final List<Map<String, dynamic>> balances;
  final orders = <Map<String, dynamic>>[];
  final fills = <Map<String, dynamic>>[];
  final deposits = <Map<String, dynamic>>[];
  final withdrawals = <Map<String, dynamic>>[];
  final tds = <Map<String, dynamic>>[];
  final swaps = <Map<String, dynamic>>[];
  final sells = <Map<String, dynamic>>[];
  final p2pOrders = <Map<String, dynamic>>[];
  final upiIds = <Map<String, dynamic>>[];
  final otcRequests = <Map<String, dynamic>>[];
  final favourites = <String>[];
  final whitelist = <Map<String, dynamic>>[];
  final sessions = <Map<String, dynamic>>[];
  final notificationsFeed = <Map<String, dynamic>>[];
  Map<String, dynamic> notificationSettings = {
    'loginAlerts': {'email': true, 'sms': true},
    'newDeviceAlerts': {'email': true, 'sms': true},
    'depositWithdrawal': {'email': true, 'sms': true},
    'orderFills': {'email': false, 'push': true},
    'productUpdates': {'email': false},
  };

  Map<String, dynamic> toPublic() => {
        'id': id,
        'name': name,
        'email': email,
        'mobile': mobile,
        'twoFactorEnabled': twoFactorEnabled,
        'kycStatus': kyc['status'],
        'betaAccess': betaAccess,
        'otcAccess': otcAccess,
        'createdAt': createdAt,
      };
}

class _Challenge {
  _Challenge(this.id, this.userId, this.next, [this.then]);
  final String id;
  final String userId;
  String next; // otp | totp
  final String? then;
}

class _Db {
  _Db(this.users);

  final List<MockUser> users;
  final challenges = <_Challenge>[];
  final accessTokens = <String, ({String userId, DateTime expires})>{};
  final refreshTokens = <String, String>{};
  final reauthTokens = <String>{};
  final waitlist = <String>{};
  final waitlistHits = <DateTime>[];
  final swapQuotes = <Map<String, dynamic>>[];
  final sellQuotes = <Map<String, dynamic>>[];
  final p2pMessages = <String, List<Map<String, dynamic>>>{};
  final p2pSim = <String, ({DateTime at, String action})>{};
  final pendingTotp = <String, String>{};

  static Map<String, dynamic> emptyKyc() => {
        'status': 'not_started',
        'steps': {'pan': false, 'secondId': false, 'selfie': false, 'location': false, 'profile': false, 'bank': false},
        'pan': null,
        'secondId': null,
        'bank': null,
        'rejectionReason': null,
        'reKycDueAt': null,
        'submittedAt': null,
      };

  static _Db initial(MockBackend b) {
    final demo = _demoUser(b);
    final fresh = newUser(b, 'new@nsexchange.test', MockBackend.demoPassword, id: 'usr_new')..twoFactorEnabled = true;
    return _Db([demo, fresh]);
  }

  static MockUser newUser(MockBackend b, String identifier, String password, {String? id}) {
    final isEmail = identifier.contains('@');
    return MockUser(
      id: id ?? b.newId('usr'),
      name: null,
      email: isEmail ? identifier.toLowerCase() : null,
      mobile: isEmail ? null : identifier,
      password: password,
      twoFactorEnabled: false,
      createdAt: b.nowIso(),
      kyc: emptyKyc(),
      balances: [
        {'asset': 'INR', 'available': '0.00', 'inEscrow': '0', 'inOrders': '0.00', 'inrValue': '0'},
      ],
    )..sessions.add(_session('ses_current', 'This device', 'NS Exchange app', '49.36.xx.xx', 'Mumbai, IN', true, b.nowIso()));
  }

  static Map<String, dynamic> _session(String id, String device, String browser, String ip, String location, bool current, String at) =>
      {'id': id, 'device': device, 'browser': browser, 'ip': ip, 'location': location, 'current': current, 'lastActiveAt': at};

  static MockUser _demoUser(MockBackend b) {
    final now = b.now();
    String ago(Duration d) => now.subtract(d).toIso8601String();
    const day = Duration(days: 1);
    const hour = Duration(hours: 1);
    final bank = {'id': 'bank_1', 'bankName': 'HDFC Bank', 'accountLast4': '4321', 'ifsc': 'HDFC0001234', 'holderName': 'ARJUN MEHTA', 'verified': true};
    final u = MockUser(
      id: 'usr_demo',
      name: 'Arjun Mehta',
      email: MockBackend.demoEmail,
      mobile: '+919876543210',
      password: MockBackend.demoPassword,
      twoFactorEnabled: true,
      otcAccess: 'approved',
      createdAt: ago(day * 40),
      kyc: {
        'status': 'approved',
        'steps': {'pan': true, 'secondId': true, 'selfie': true, 'location': true, 'profile': true, 'bank': true},
        'pan': {'last4': '234F', 'nameOnPan': 'ARJUN MEHTA'},
        'secondId': {'type': 'aadhaar_digilocker', 'last4': '9012'},
        'bank': bank,
        'rejectionReason': null,
        'reKycDueAt': null,
        'submittedAt': ago(day * 20),
      },
      balances: [
        {'asset': 'INR', 'available': '250000.00', 'inEscrow': '0', 'inOrders': '15000.00', 'inrValue': '0'},
        {'asset': 'BTC', 'available': '0.04210000', 'inEscrow': '0', 'inOrders': '0.00500000', 'inrValue': '0'},
        {'asset': 'ETH', 'available': '1.250000', 'inEscrow': '0', 'inOrders': '0', 'inrValue': '0'},
        {'asset': 'USDT', 'available': '1520.50', 'inEscrow': '120.00', 'inOrders': '0', 'inrValue': '0'},
      ],
    );

    Map<String, dynamic> order(String id, String symbol, String side, String type, String? price, String qty, String status, String at) {
      final filled = status == 'filled';
      return {
        'id': id, 'clientOrderId': 'c_$id', 'symbol': symbol, 'side': side, 'type': type, 'price': price, 'stopPrice': null,
        'qty': qty, 'filledQty': filled ? qty : '0', 'avgPrice': filled ? (price ?? '304200.00') : null, 'status': status,
        'fee': filled ? '61.00' : '0', 'feeAsset': 'INR', 'tds': filled && side == 'sell' ? '304.20' : '0', 'createdAt': at, 'updatedAt': at,
      };
    }

    Map<String, dynamic> fill(String id, String orderId, String symbol, String side, String price, String qty, String ts) {
      final quote = double.parse(price) * double.parse(qty);
      final fee = quote * 0.002;
      return {
        'id': id, 'orderId': orderId, 'symbol': symbol, 'side': side, 'price': price, 'qty': qty,
        'quoteQty': quote.toStringAsFixed(2), 'fee': fee.toStringAsFixed(2), 'feeAsset': symbol.split('-')[1],
        'gst': (fee * 0.18).toStringAsFixed(2), 'tds': side == 'sell' ? (quote * 0.01).toStringAsFixed(2) : '0.00', 'ts': ts,
      };
    }

    Map<String, dynamic> tdsRow(String id, String symbol, String sale, String ts) => {
          'id': id, 'ts': ts, 'reference': 'TRD-${id.toUpperCase()}', 'symbol': symbol, 'saleValueInr': sale,
          'tdsInr': (double.parse(sale) * 0.01).toStringAsFixed(2), 'section': '194S',
        };

    u.orders.addAll([
      order('ord_1', 'BTC-INR', 'buy', 'limit', '8300000.00', '0.001800', 'open', ago(hour * 2)),
      order('ord_2', 'BTC-INR', 'sell', 'limit', '8900000.00', '0.005000', 'open', ago(hour * 5)),
      order('ord_3', 'ETH-INR', 'buy', 'limit', '305000.00', '0.10000', 'filled', ago(day * 3)),
      order('ord_4', 'ETH-INR', 'sell', 'market', null, '0.10000', 'filled', ago(day * 6)),
      order('ord_5', 'BTC-USDT', 'buy', 'limit', '94000.00', '0.001000', 'cancelled', ago(day * 9)),
    ]);
    u.fills.addAll([
      fill('fil_1', 'ord_3', 'ETH-INR', 'buy', '305000.00', '0.10000', ago(day * 3)),
      fill('fil_2', 'ord_4', 'ETH-INR', 'sell', '304200.00', '0.10000', ago(day * 6)),
      fill('fil_3', 'ord_x', 'BTC-INR', 'buy', '8150000.00', '0.010000', ago(day * 12)),
      fill('fil_4', 'ord_y', 'BTC-INR', 'sell', '8420000.00', '0.002000', ago(day * 15)),
      fill('fil_5', 'ord_z', 'USDT-INR', 'buy', '89.10', '1500.00', ago(day * 18)),
    ]);
    u.deposits.addAll([
      {'id': 'dep_1', 'asset': 'INR', 'network': null, 'amount': '200000.00', 'status': 'completed', 'reference': 'HDFCN52026112345678', 'createdAt': ago(day * 19)},
      {'id': 'dep_2', 'asset': 'INR', 'network': null, 'amount': '100000.00', 'status': 'completed', 'reference': '432198765432', 'createdAt': ago(day * 14)},
      {'id': 'dep_3', 'asset': 'USDT', 'network': 'TRC20', 'amount': '500.00', 'status': 'completed', 'reference': '7f3c9a1e2b4d6f8091a2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f7a8', 'confirmations': 20, 'requiredConfirmations': 20, 'createdAt': ago(day * 8)},
      {'id': 'dep_4', 'asset': 'ETH', 'network': 'ERC20', 'amount': '0.500000', 'status': 'processing', 'reference': '0x9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d3e2f1a0b9c8d7e6f5a4b3c2d1e0f9a8b', 'confirmations': 7, 'requiredConfirmations': 12, 'createdAt': ago(hour)},
    ]);
    u.withdrawals.addAll([
      {'id': 'wd_1', 'asset': 'INR', 'network': null, 'amount': '25000.00', 'fee': '10.00', 'tds': '0', 'destination': 'HDFC Bank ••••4321', 'status': 'completed', 'reference': 'IMPS432112345678', 'createdAt': ago(day * 10)},
      {'id': 'wd_2', 'asset': 'USDT', 'network': 'TRC20', 'amount': '100.00', 'fee': '1.00', 'tds': '0', 'destination': 'TQn9Y2…bDnX', 'status': 'completed', 'reference': 'a1b2c3d4e5f6…', 'createdAt': ago(day * 7)},
    ]);
    u.tds.addAll([tdsRow('tds_1', 'ETH-INR', '30420.00', ago(day * 6)), tdsRow('tds_2', 'BTC-INR', '16840.00', ago(day * 15))]);
    u.upiIds.add({'id': 'upi_1', 'vpa': 'arjun.mehta@okhdfc', 'vpaMasked': maskVpa('arjun.mehta@okhdfc'), 'holderName': 'ARJUN MEHTA', 'verified': true});
    u.favourites.addAll(['BTC-INR', 'ETH-INR', 'USDT-INR']);
    u.whitelist.add({'id': 'wl_1', 'asset': 'USDT', 'network': 'TRC20', 'address': 'TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbDnX', 'memo': null, 'label': 'My Ledger', 'createdAt': ago(day * 20)});
    u.sessions.addAll([
      _session('ses_current', 'This device', 'NS Exchange app', '49.36.xx.xx', 'Mumbai, IN', true, b.nowIso()),
      _session('ses_2', 'Windows PC', 'Chrome', '106.51.xx.xx', 'Bengaluru, IN', false, ago(day * 2)),
    ]);
    u.p2pOrders.addAll(seedP2pOrders(b.market, now));
    u.notificationsFeed.addAll([
      {'id': 'ntf_1', 'type': 'deposit_credited', 'title': 'Deposit credited', 'body': 'Your ETH deposit is being confirmed on the network.', 'link': '/history?tab=deposits', 'read': false, 'at': ago(hour)},
      {'id': 'ntf_2', 'type': 'p2p_update', 'title': 'P2P dispute under review', 'body': 'Our team is reviewing your P2P dispute. We reply within 24 hours.', 'link': '/p2p/orders/p2po_seed_dispute', 'read': false, 'at': ago(day * 2)},
      {'id': 'ntf_3', 'type': 'order_filled', 'title': 'Order filled', 'body': 'Your ETH/INR buy order was filled.', 'link': '/history?tab=trades', 'read': true, 'at': ago(day * 3)},
      {'id': 'ntf_4', 'type': 'security_alert', 'title': 'New login', 'body': 'New login from Chrome on Windows. If this was not you, secure your account now.', 'link': '/account/security', 'read': true, 'at': ago(day * 2)},
      {'id': 'ntf_5', 'type': 'announcement', 'title': 'NS Exchange beta opens in January 2027', 'body': 'Invited users can start trading from around 19 January 2027.', 'link': '/announcements/beta-opens-january-2027', 'read': true, 'at': ago(day * 13)},
    ]);
    return u;
  }
}

/// ab••••ta@okhdfc
String maskVpa(String vpa) {
  final i = vpa.indexOf('@');
  if (i < 0) return vpa;
  final name = vpa.substring(0, i);
  return '${name.substring(0, math.min(2, name.length))}••••${name.length > 4 ? name.substring(name.length - 2) : ''}${vpa.substring(i)}';
}

/// A tiny valid one-page PDF so exports open in mock mode.
Uint8List minimalPdf(String text) {
  final safe = text.replaceAll(RegExp(r'[()\\]'), '');
  final stream = 'BT /F1 18 Tf 72 720 Td (NS Exchange - $safe) Tj ET BT /F1 11 Tf 72 690 Td (Mock document generated by the in-app mock server.) Tj ET';
  final objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    '<< /Length ${stream.length} >>\nstream\n$stream\nendstream',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  final out = StringBuffer('%PDF-1.4\n');
  final offsets = <int>[];
  for (var i = 0; i < objs.length; i++) {
    offsets.add(out.length);
    out.write('${i + 1} 0 obj\n${objs[i]}\nendobj\n');
  }
  final xref = out.length;
  out.write('xref\n0 ${objs.length + 1}\n0000000000 65535 f \n');
  for (final o in offsets) {
    out.write('${o.toString().padLeft(10, '0')} 00000 n \n');
  }
  out.write('trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n$xref\n%%EOF');
  return Uint8List.fromList(latin1.encode(out.toString()));
}

/// Data for the mock WebSocket (lib/api/mock/mock_ws.dart). Returns null when the
/// channel is unknown or private and the token is not valid.
extension MockStream on MockBackend {
  Object? streamPayload(String channel, {String? token}) {
    final parts = channel.split(':');
    final u = userForToken(token);
    switch (parts[0]) {
      case 'tickers':
        return market.tickers();
      case 'book':
        return market.book(parts[1]);
      case 'trades':
        return market.trades(parts[1], 1 + _rng.nextInt(3));
      case 'balances':
        return u == null ? null : _priced(u);
      case 'notifications':
        return null; // pushed on change only
      default:
        return null;
    }
  }

  /// The user's latest unread notification, for the "notifications" channel.
  Map<String, dynamic>? latestNotification(String? token) => userForToken(token)?.notificationsFeed.firstOrNull;
}
