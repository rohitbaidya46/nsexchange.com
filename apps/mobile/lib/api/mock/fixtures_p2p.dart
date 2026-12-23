import 'fixtures_market.dart';
import 'mock_backend.dart' show maskVpa;

/// P2P merchants and offers. Port of apps/web/src/mocks/fixtures/p2p.ts.

String _joined(int days) => DateTime.utc(2026, 12, 1).subtract(Duration(days: days)).toIso8601String();

final merchants = <Map<String, dynamic>>[
  {'id': 'mer_kavya', 'name': 'KavyaTrades', 'verified': true, 'completionRate': '99.2', 'tradeCount30d': 1843, 'avgReleaseMin': 2, 'online': true, 'joinedAt': _joined(420), 'positiveFeedbackPct': '99.6'},
  {'id': 'mer_rupeeswift', 'name': 'RupeeSwift', 'verified': true, 'completionRate': '98.7', 'tradeCount30d': 1210, 'avgReleaseMin': 3, 'online': true, 'joinedAt': _joined(380), 'positiveFeedbackPct': '99.1'},
  {'id': 'mer_desiusdt', 'name': 'DesiUSDT', 'verified': true, 'completionRate': '97.9', 'tradeCount30d': 654, 'avgReleaseMin': 4, 'online': true, 'joinedAt': _joined(250), 'positiveFeedbackPct': '98.4'},
  {'id': 'mer_mumbaiotc', 'name': 'MumbaiDesk', 'verified': true, 'completionRate': '99.5', 'tradeCount30d': 2311, 'avgReleaseMin': 1, 'online': false, 'joinedAt': _joined(510), 'positiveFeedbackPct': '99.8'},
  {'id': 'mer_chaiswap', 'name': 'ChaiAndCrypto', 'verified': false, 'completionRate': '95.4', 'tradeCount30d': 188, 'avgReleaseMin': 6, 'online': true, 'joinedAt': _joined(90), 'positiveFeedbackPct': '96.9'},
];

/// Payee details a merchant shows to a buyer (only inside an order).
const merchantPayee = <String, Map<String, String>>{
  'mer_kavya': {'name': 'KAVYA ENTERPRISES', 'vpa': 'kavya.trades@okaxis', 'accountLast4': '7781', 'ifsc': 'UTIB0000123'},
  'mer_rupeeswift': {'name': 'RUPEESWIFT LLP', 'vpa': 'rupeeswift@okicici', 'accountLast4': '5512', 'ifsc': 'ICIC0000456'},
  'mer_desiusdt': {'name': 'ROHAN DESAI', 'vpa': 'desiusdt@oksbi', 'accountLast4': '9034', 'ifsc': 'SBIN0000789'},
  'mer_mumbaiotc': {'name': 'MUMBAI DESK PVT LTD', 'vpa': 'mumbaidesk@okhdfcbank', 'accountLast4': '2207', 'ifsc': 'HDFC0000321'},
  'mer_chaiswap': {'name': 'ANIL KUMAR', 'vpa': 'chaicrypto@ybl', 'accountLast4': '6610', 'ifsc': 'KKBK0000654'},
};

typedef _OfferSeed = ({String id, String merchantId, String side, double margin, int min, int max, int qty, List<String> methods, int window, String? terms});

const List<_OfferSeed> _seeds = [
  (id: 'off_b1', merchantId: 'mer_kavya', side: 'buy', margin: 0.006, min: 1000, max: 100000, qty: 8500, methods: ['upi', 'imps'], window: 15, terms: 'Pay only from your own account in your KYC name. No third-party payments.'),
  (id: 'off_b2', merchantId: 'mer_rupeeswift', side: 'buy', margin: 0.008, min: 5000, max: 200000, qty: 12000, methods: ['imps', 'neft'], window: 30, terms: null),
  (id: 'off_b3', merchantId: 'mer_desiusdt', side: 'buy', margin: 0.01, min: 500, max: 25000, qty: 1800, methods: ['upi'], window: 15, terms: null),
  (id: 'off_b4', merchantId: 'mer_mumbaiotc', side: 'buy', margin: 0.005, min: 50000, max: 500000, qty: 40000, methods: ['imps', 'neft'], window: 30, terms: null),
  (id: 'off_b5', merchantId: 'mer_chaiswap', side: 'buy', margin: 0.012, min: 500, max: 10000, qty: 600, methods: ['upi'], window: 15, terms: null),
  (id: 'off_s1', merchantId: 'mer_kavya', side: 'sell', margin: 0.004, min: 1000, max: 100000, qty: 9000, methods: ['upi', 'imps'], window: 15, terms: 'I pay within 5 minutes to your verified UPI ID or bank account.'),
  (id: 'off_s2', merchantId: 'mer_rupeeswift', side: 'sell', margin: 0.006, min: 2000, max: 150000, qty: 15000, methods: ['imps', 'neft'], window: 30, terms: null),
  (id: 'off_s3', merchantId: 'mer_desiusdt', side: 'sell', margin: 0.008, min: 500, max: 30000, qty: 2500, methods: ['upi'], window: 15, terms: null),
];

const buyFeePct = '0.20';

/// Offers priced off the live USDT/INR mock price.
List<Map<String, dynamic>> offers(MarketSim m) {
  final spot = m.inrPrice('USDT');
  return [
    for (final s in _seeds)
      {
        'id': s.id,
        'side': s.side,
        'asset': 'USDT',
        'price': (s.side == 'buy' ? spot * (1 + s.margin) : spot * (1 - s.margin)).toStringAsFixed(2),
        'minInr': s.min.toStringAsFixed(2),
        'maxInr': s.max.toStringAsFixed(2),
        'availableQty': s.qty.toStringAsFixed(2),
        'paymentMethods': s.methods,
        // Fees come out of the crypto the user receives, so only a buy carries one.
        'feePct': s.side == 'buy' ? buyFeePct : '0.00',
        'paymentWindowMin': s.window,
        'merchant': merchants.firstWhere((x) => x['id'] == s.merchantId),
        'terms': s.terms,
      },
  ];
}

/// A finished buy and a sell still held in escrow under dispute (the 120 USDT "In escrow").
List<Map<String, dynamic>> seedP2pOrders(MarketSim m, DateTime now) {
  String ago(Duration d) => now.subtract(d).toIso8601String();
  const day = Duration(days: 1);
  const min = Duration(minutes: 1);
  final all = offers(m);
  final buy = all.firstWhere((o) => o['id'] == 'off_b1');
  final sell = all.firstWhere((o) => o['id'] == 'off_s2');
  final kp = merchantPayee['mer_kavya']!;
  return [
    {
      'id': 'p2po_seed_dispute', 'offer': {...sell, 'price': '87.40'}, 'side': 'sell', 'amountInr': '10488.00', 'qty': '120.00', 'feeQty': '0.00', 'netQty': '120.00', 'tdsInr': '104.88',
      'status': 'disputed', 'payee': {'name': 'ARJUN MEHTA', 'method': 'imps', 'accountLast4': '4321', 'ifsc': 'HDFC0001234'},
      'payByAt': ago(day * 2 - min * 30), 'paidAt': ago(day * 2 - min * 10),
      'myPaymentMethod': {'id': 'bank_1', 'method': 'imps', 'label': 'HDFC Bank ••••4321'}, 'proofUploaded': true,
      'dispute': {'id': 'dsp_seed', 'reason': 'not_received', 'description': 'Buyer says paid but nothing has reached my HDFC account.', 'status': 'under_review', 'evidenceCount': 1, 'openedAt': ago(day * 2 - min * 5)},
      'createdAt': ago(day * 2 - min * 45), 'updatedAt': ago(day * 2 - min * 5),
    },
    {
      'id': 'p2po_seed_done', 'offer': {...buy, 'price': '88.95'}, 'side': 'buy', 'amountInr': '8895.00', 'qty': '100.00', 'feeQty': '0.20', 'netQty': '99.80', 'tdsInr': '0.00',
      'status': 'released', 'payee': {'name': kp['name'], 'method': 'upi', 'vpa': kp['vpa']},
      'payByAt': ago(day * 5 - min * 15), 'paidAt': ago(day * 5 - min * 25),
      'myPaymentMethod': {'id': 'upi_1', 'method': 'upi', 'label': maskVpa('arjun.mehta@okhdfc')}, 'proofUploaded': true, 'dispute': null,
      'createdAt': ago(day * 5 - min * 30), 'updatedAt': ago(day * 5 - min * 22),
    },
  ];
}
