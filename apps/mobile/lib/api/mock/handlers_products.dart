part of 'mock_backend.dart';

const _swapSpread = 0.005;
const _quoteTtl = Duration(seconds: 12);
const _sellFee = 0.005;
const _swapAssets = ['INR', 'USDT', 'BTC', 'ETH'];
const _sellAssets = ['USDT', 'BTC', 'ETH'];
const _otcAssets = ['BTC', 'ETH', 'USDT'];
const _otcMinInr = 2500000;
const _p2pDaily = 200000;
const _p2pPerOrder = 100000;
const _p2pFinal = ['released', 'cancelled', 'expired'];

extension on MockBackend {
  String _fixed(double n, String asset) => n.toStringAsFixed(decOf(asset));

  // ---------------------------------------------------------------- P2P helpers

  Map<String, dynamic> _msg(String orderId, String from, String text, [String? attachmentUrl]) {
    final m = {'id': newId('msg'), 'orderId': orderId, 'from': from, 'text': text, 'attachmentUrl': attachmentUrl, 'at': nowIso()};
    _db.p2pMessages.putIfAbsent(orderId, () => []).add(m);
    return m;
  }

  double _usedToday(MockUser u) {
    // Midnight IST today, as UTC.
    final ist = now().add(const Duration(hours: 5, minutes: 30));
    final start = DateTime.utc(ist.year, ist.month, ist.day).subtract(const Duration(hours: 5, minutes: 30));
    return u.p2pOrders
        .where((o) => !DateTime.parse(o['createdAt'] as String).isBefore(start) && !['cancelled', 'expired'].contains(o['status']))
        .fold(0.0, (s, o) => s + num_(o['amountInr']));
  }

  List<({String id, List<String> methods, String label, Map<String, dynamic> payee})> _myMethods(MockUser u) {
    final b = u.kyc['bank'] as Map<String, dynamic>?;
    return [
      if (b != null && b['verified'] == true)
        (
          id: b['id'] as String,
          methods: const ['imps', 'neft'],
          label: '${b['bankName']} ••••${b['accountLast4']}',
          payee: {'name': b['holderName'], 'method': 'imps', 'accountLast4': b['accountLast4'], 'ifsc': b['ifsc']},
        ),
      for (final x in u.upiIds.where((x) => x['verified'] == true))
        (id: x['id'] as String, methods: const ['upi'], label: x['vpaMasked'] as String, payee: {'name': x['holderName'], 'method': 'upi', 'vpa': x['vpaMasked']}),
    ];
  }

  /// Advance an order through time: expiry and the simulated merchant's actions.
  void _tick(MockUser u, Map<String, dynamic> o) {
    if (_p2pFinal.contains(o['status'])) return;
    final t = now();
    final id = o['id'] as String;
    if (o['status'] == 'pending_payment' && t.isAfter(DateTime.parse(o['payByAt'] as String))) {
      o['status'] = 'expired';
      o['updatedAt'] = nowIso();
      if (o['side'] == 'sell') {
        add(u, 'USDT', 'inEscrow', -num_(o['qty']));
        add(u, 'USDT', 'available', num_(o['qty']));
      }
      _msg(id, 'system', o['side'] == 'sell' ? 'The buyer did not pay in time. Your USDT has been returned from escrow.' : 'Payment time ran out, so the order expired.');
      _db.p2pSim.remove(id);
      return;
    }
    final sim = _db.p2pSim[id];
    if (sim == null || t.isBefore(sim.at) || o['status'] == 'disputed') return;
    _db.p2pSim.remove(id);
    final mpm = o['myPaymentMethod'] as Map<String, dynamic>;
    if (sim.action == 'merchant_paid' && o['status'] == 'pending_payment') {
      o
        ..['status'] = 'paid'
        ..['paidAt'] = nowIso()
        ..['proofUploaded'] = true
        ..['updatedAt'] = nowIso();
      _msg(id, 'counterparty', "I've paid ${fmtInr(num_(o['amountInr']))} to ${mpm['label']}. Please check and release.", 'mock://proof/payment-screenshot.png');
      _msg(id, 'system', 'The buyer marked the order as paid. Check that the money has reached your own account before you release. Never release on a screenshot alone.');
      notify(u, 'p2p_update', 'Buyer marked as paid', 'Check your account, then release the USDT in the app.', link: '/p2p/orders/$id');
    }
    if (sim.action == 'merchant_release' && o['status'] == 'paid') {
      o['status'] = 'released';
      o['updatedAt'] = nowIso();
      add(u, 'USDT', 'available', num_(o['netQty']));
      _msg(id, 'system', 'The seller released ${o['netQty']} USDT from escrow to your wallet.');
      notify(u, 'p2p_update', 'USDT released', 'The seller released your USDT. It is in your wallet now.', link: '/p2p/orders/$id');
    }
  }

  Map<String, dynamic> _order(_Ctx c) {
    final u = c.user;
    final o = u.p2pOrders.where((x) => x['id'] == c.p('id')).firstOrNull;
    if (o == null) throw const MockError(404, 'not_found', 'Order not found.');
    _tick(u, o);
    return o;
  }

  void _registerProducts() {
    // ---------------------------------------------------------------- swap
    _on('POST', '/swap/quotes', (c) {
      final u = c.user;
      requireKyc(u);
      final b = c.body;
      final from = '${b['from']}', to = '${b['to']}';
      if (!_swapAssets.contains(from) || !_swapAssets.contains(to) || from == to) throw const MockError(400, 'unsupported_pair', 'This swap pair is not available.');
      final rate = market.inrPrice(from) / market.inrPrice(to) * (1 - _swapSpread);
      double amountFrom, amountTo;
      if (b['amountTo'] != null) {
        amountTo = num_(b['amountTo']);
        amountFrom = amountTo / rate;
      } else {
        amountFrom = num_(b['amountFrom']);
        amountTo = amountFrom * rate;
      }
      MockError fe(String m, String code) => MockError(400, code, m, fieldErrors: {'amount': m});
      if (!(amountFrom > 0)) throw fe('Enter an amount.', 'invalid_amount');
      final fromInr = amountFrom * market.inrPrice(from);
      if (fromInr < 100) throw fe('Minimum swap is ₹100.', 'below_minimum');
      if (amountFrom > available(u, from)) throw fe('Not enough $from available.', 'insufficient_balance');
      final q = {
        'id': newId('swq'), 'userId': u.id, 'from': from, 'to': to,
        'amountFrom': _fixed(amountFrom, from), 'amountTo': _fixed(amountTo, to),
        'rate': rate.toStringAsPrecision(10), 'spreadPct': (_swapSpread * 100).toStringAsFixed(2),
        'gstInr': (fromInr * _swapSpread * 0.18).toStringAsFixed(2),
        'tdsInr': to == 'INR' && from != 'INR' ? (amountTo * 0.01).toStringAsFixed(2) : '0.00',
        'expiresAt': now().add(_quoteTtl).toIso8601String(),
      };
      _db.swapQuotes
        ..removeWhere((x) => x['userId'] == u.id)
        ..insert(0, q);
      return MockResponse(200, Map.of(q)..remove('userId'));
    });

    _on('POST', '/swap/quotes/:id/accept', (c) {
      final u = c.user;
      final q = _db.swapQuotes.where((x) => x['id'] == c.p('id') && x['userId'] == u.id).firstOrNull;
      if (q == null) throw const MockError(404, 'quote_not_found', 'Quote not found. Get a new quote.');
      if (now().isAfter(DateTime.parse(q['expiresAt'] as String))) throw const MockError(410, 'quote_expired', 'This quote has expired. Refresh to get a new rate.');
      final from = q['from'] as String, to = q['to'] as String;
      if (num_(q['amountFrom']) > available(u, from)) throw MockError(400, 'insufficient_balance', 'Not enough $from available.');
      final tds = num_(q['tdsInr']);
      add(u, from, 'available', -num_(q['amountFrom']));
      add(u, to, 'available', num_(q['amountTo']) - tds);
      final swap = {
        'id': newId('swp'), 'from': from, 'to': to, 'amountFrom': q['amountFrom'], 'amountTo': (num_(q['amountTo']) - tds).toStringAsFixed(decOf(to)),
        'rate': q['rate'], 'tdsInr': q['tdsInr'], 'gstInr': q['gstInr'], 'status': 'completed', 'createdAt': nowIso(),
      };
      u.swaps.insert(0, swap);
      if (tds > 0) _addTds(u, swap['id'] as String, '$from-INR (Swap)', num_(q['amountTo']));
      _db.swapQuotes.remove(q);
      notify(u, 'swap_done', 'Swap complete', 'You swapped ${q['amountFrom']} $from for ${swap['amountTo']} $to.', link: '/history?tab=swaps');
      return MockResponse(200, swap);
    });

    // ---------------------------------------------------------------- sell to bank
    _on('POST', '/sell/quotes', (c) {
      final u = c.user;
      requireKyc(u);
      final asset = '${c.body['asset']}';
      if (!_sellAssets.contains(asset)) throw const MockError(400, 'unsupported_asset', 'This coin cannot be sold to bank.');
      final amount = num_(c.body['amount']);
      MockError fe(String m, String code) => MockError(400, code, m, fieldErrors: {'amount': m});
      if (!(amount > 0)) throw fe('Enter an amount.', 'invalid_amount');
      if (amount > available(u, asset)) throw fe('Not enough $asset available.', 'insufficient_balance');
      final rate = market.inrPrice(asset) * 0.998; // Live NS Exchange rate (bid side)
      final gross = amount * rate;
      if (gross < 500) throw fe('Minimum sale is ₹500.', 'below_minimum');
      final tds = gross * 0.01, fee = gross * _sellFee, gst = fee * 0.18;
      final q = {
        'id': newId('slq'), 'userId': u.id, 'asset': asset, 'amount': _fixed(amount, asset), 'rate': rate.toStringAsFixed(2),
        'grossInr': gross.toStringAsFixed(2), 'tdsInr': tds.toStringAsFixed(2), 'feeInr': fee.toStringAsFixed(2), 'gstInr': gst.toStringAsFixed(2),
        'netInr': (gross - tds - fee - gst).toStringAsFixed(2), 'expiresAt': now().add(_quoteTtl).toIso8601String(),
      };
      _db.sellQuotes
        ..removeWhere((x) => x['userId'] == u.id)
        ..insert(0, q);
      return MockResponse(200, Map.of(q)..remove('userId'));
    });

    _on('POST', '/sell/quotes/:id/accept', (c) {
      final u = c.user;
      _requireReauth(c);
      final q = _db.sellQuotes.where((x) => x['id'] == c.p('id') && x['userId'] == u.id).firstOrNull;
      if (q == null) throw const MockError(404, 'quote_not_found', 'Quote not found. Get a new quote.');
      if (now().isAfter(DateTime.parse(q['expiresAt'] as String))) throw const MockError(410, 'quote_expired', 'This quote has expired. Refresh to get a new rate.');
      final bank = u.kyc['bank'] as Map<String, dynamic>?;
      if (bank == null || bank['verified'] != true || c.body['bankAccountId'] != bank['id']) throw const MockError(400, 'bank_not_verified', 'Payouts go only to your own verified bank account.');
      final asset = q['asset'] as String;
      if (num_(q['amount']) > available(u, asset)) throw MockError(400, 'insufficient_balance', 'Not enough $asset available.');
      add(u, asset, 'available', -num_(q['amount']));
      final order = {...q, 'id': newId('sel'), 'status': 'completed', 'bankAccount': bank, 'utr': 'IMPS${now().millisecondsSinceEpoch.toString().substring(1)}', 'createdAt': nowIso()}
        ..remove('userId')
        ..remove('expiresAt');
      u.sells.insert(0, order);
      _addTds(u, order['id'] as String, '$asset-INR (Sell to bank)', num_(q['grossInr']));
      _db.sellQuotes.remove(q);
      notify(u, 'sell_paid', 'INR sent to your bank', '${fmtInr(num_(q['netInr']))} is on its way to ${bank['bankName']} ••••${bank['accountLast4']} by IMPS.', link: '/sell/${order['id']}');
      return MockResponse(200, order);
    });

    _on('GET', '/sell/orders/:id', (c) {
      final o = c.user.sells.where((x) => x['id'] == c.p('id')).firstOrNull;
      if (o == null) throw const MockError(404, 'not_found', 'Sell order not found.');
      return MockResponse(200, o);
    });

    _on('GET', '/history/swaps', (c) => page(inRange(c.user.swaps, c.req.query)));
    _on('GET', '/history/sells', (c) => page(inRange(c.user.sells, c.req.query)));

    // ---------------------------------------------------------------- P2P
    _on('GET', '/p2p/offers', (c) {
      final side = c.q('side') ?? 'buy';
      final amount = num_(c.q('amountInr') ?? '0');
      final method = c.q('method');
      final merchantId = c.q('merchantId');
      final list = offers(market)
          .where((o) => merchantId != null ? (o['merchant'] as Map)['id'] == merchantId : o['side'] == side)
          .where((o) => !(amount > 0) || (amount >= num_(o['minInr']) && amount <= num_(o['maxInr'])))
          .where((o) => method == null || (o['paymentMethods'] as List).contains(method))
          .toList()
        // Online merchants first, then best price: lowest when buying, highest when selling.
        ..sort((a, b) {
          final on = ((b['merchant'] as Map)['online'] == true ? 1 : 0) - ((a['merchant'] as Map)['online'] == true ? 1 : 0);
          if (on != 0) return on;
          final d = num_(a['price']).compareTo(num_(b['price']));
          return a['side'] == 'buy' ? d : -d;
        });
      return MockResponse(200, list);
    });

    _on('GET', '/p2p/offers/:id', (c) {
      final o = offers(market).where((x) => x['id'] == c.p('id')).firstOrNull;
      if (o == null) throw const MockError(404, 'not_found', 'Offer not found.');
      return MockResponse(200, o);
    });

    _on('GET', '/p2p/merchants/:id', (c) {
      final m = merchants.where((x) => x['id'] == c.p('id')).firstOrNull;
      if (m == null) throw const MockError(404, 'not_found', 'Merchant not found.');
      return MockResponse(200, m);
    });

    _on('GET', '/p2p/limits', (c) => MockResponse(200, {
          'dailyLimitInr': _p2pDaily.toStringAsFixed(2),
          'usedTodayInr': _usedToday(c.user).toStringAsFixed(2),
          'perOrderMaxInr': _p2pPerOrder.toStringAsFixed(2),
          'role': 'user',
        }));

    _on('POST', '/p2p/orders', (c) {
      final u = c.user;
      requireKyc(u);
      final b = c.body;
      final offer = offers(market).where((x) => x['id'] == b['offerId']).firstOrNull;
      if (offer == null) throw const MockError(404, 'offer_not_found', 'This offer is no longer available.');
      final merchant = offer['merchant'] as Map<String, dynamic>;
      if (merchant['online'] != true) throw const MockError(409, 'merchant_offline', 'This merchant is offline. Pick another offer.');
      final amount = num_(b['amountInr']);
      MockError fe(String m) => MockError(400, 'invalid_amount', m, fieldErrors: {'amountInr': m});
      if (!(amount > 0)) throw fe('Enter an amount in INR.');
      if (amount < num_(offer['minInr']) || amount > num_(offer['maxInr'])) throw fe('This offer takes ${fmtInr(num_(offer['minInr']))} to ${fmtInr(num_(offer['maxInr']))}.');
      if (amount > _p2pPerOrder) throw fe('The most per order is ${fmtInr(_p2pPerOrder)}.');
      if (_usedToday(u) + amount > _p2pDaily) throw fe('This would go over your daily P2P limit. You have ${fmtInr(_p2pDaily - _usedToday(u))} left today.');
      final pm = _myMethods(u).where((m) => m.id == b['paymentMethodId']).firstOrNull;
      if (pm == null) throw const MockError(400, 'payment_method_not_verified', 'Use one of your own verified bank accounts or UPI IDs.', fieldErrors: {'paymentMethodId': 'Choose your own verified account.'});
      final method = pm.methods.where((m) => (offer['paymentMethods'] as List).contains(m)).firstOrNull;
      if (method == null) throw const MockError(400, 'payment_method_unsupported', 'This merchant does not accept that payment method.', fieldErrors: {'paymentMethodId': 'This merchant does not accept that payment method.'});
      final qty = amount / num_(offer['price']);
      if (qty > num_(offer['availableQty'])) throw fe('The merchant does not have that much USDT available.');
      if (offer['side'] == 'sell' && qty > available(u, 'USDT')) throw fe('Not enough USDT available to sell.');
      final feeQty = qty * num_(offer['feePct']) / 100;
      final mp = merchantPayee[merchant['id']]!;
      final window = offer['paymentWindowMin'] as int;
      final o = <String, dynamic>{
        'id': newId('p2po'), 'offer': offer, 'side': offer['side'], 'amountInr': amount.toStringAsFixed(2), 'qty': qty.toStringAsFixed(2),
        'feeQty': feeQty.toStringAsFixed(2), 'netQty': (qty - feeQty).toStringAsFixed(2),
        'tdsInr': offer['side'] == 'sell' ? (amount * 0.01).toStringAsFixed(2) : '0.00',
        'status': 'pending_payment',
        // On a buy the user pays the merchant; on a sell the merchant pays the user's own account.
        'payee': offer['side'] == 'buy'
            ? {'name': mp['name'], 'method': method, if (method == 'upi') 'vpa': mp['vpa'] else ...{'accountLast4': mp['accountLast4'], 'ifsc': mp['ifsc']}}
            : {...pm.payee, 'method': method},
        'payByAt': now().add(Duration(minutes: window)).toIso8601String(),
        'paidAt': null,
        'myPaymentMethod': {'id': pm.id, 'method': method, 'label': pm.label},
        'proofUploaded': false, 'dispute': null, 'createdAt': nowIso(), 'updatedAt': nowIso(),
      };
      final id = o['id'] as String;
      if (o['side'] == 'sell') {
        add(u, 'USDT', 'available', -qty);
        add(u, 'USDT', 'inEscrow', qty);
        _db.p2pSim[id] = (at: now().add(simDelay), action: 'merchant_paid');
        _msg(id, 'system', '${o['qty']} USDT is locked in escrow. The buyer has $window minutes to pay into ${pm.label}. Release only after the money is in your account.');
      } else {
        _msg(id, 'system', "${merchant['name']}'s USDT is locked in escrow. Pay within $window minutes from your own account (${pm.label}), then tap \"I have paid\". Never pay to details sent in chat.");
      }
      u.p2pOrders.insert(0, o);
      return MockResponse(201, o);
    });

    _on('GET', '/p2p/orders', (c) {
      final u = c.user;
      for (final o in u.p2pOrders) {
        _tick(u, o);
      }
      return page(inRange(u.p2pOrders, c.req.query));
    });

    _on('GET', '/p2p/orders/:id', (c) => MockResponse(200, _order(c)));

    _on('POST', '/p2p/orders/:id/paid', (c) {
      final o = _order(c);
      if (o['side'] != 'buy' || o['status'] != 'pending_payment') throw const MockError(409, 'invalid_state', 'This order cannot be marked as paid.');
      o
        ..['status'] = 'paid'
        ..['paidAt'] = nowIso()
        ..['updatedAt'] = nowIso();
      _msg(o['id'] as String, 'system', 'You marked the order as paid. The seller is checking their account and will release the USDT from escrow.');
      _db.p2pSim[o['id'] as String] = (at: now().add(simDelay), action: 'merchant_release');
      return MockResponse(200, o);
    });

    _on('POST', '/p2p/orders/:id/release', (c) {
      final u = c.user;
      _requireReauth(c);
      final o = _order(c);
      if (o['side'] != 'sell' || o['status'] != 'paid') throw const MockError(409, 'invalid_state', 'You can release only after the buyer has paid.');
      add(u, 'USDT', 'inEscrow', -num_(o['qty']));
      o['status'] = 'released';
      o['updatedAt'] = nowIso();
      _addTds(u, o['id'] as String, 'USDT-INR (P2P)', num_(o['amountInr']));
      _msg(o['id'] as String, 'system', 'You released ${o['qty']} USDT from escrow to the buyer. ₹${o['tdsInr']} TDS applies and appears in your TDS statement.');
      return MockResponse(200, o);
    });

    _on('POST', '/p2p/orders/:id/cancel', (c) {
      final o = _order(c);
      if (o['side'] != 'buy' || o['status'] != 'pending_payment') throw const MockError(409, 'invalid_state', 'Only the buyer can cancel, and only before paying.');
      o['status'] = 'cancelled';
      o['updatedAt'] = nowIso();
      _db.p2pSim.remove(o['id']);
      _msg(o['id'] as String, 'system', 'You cancelled the order. The seller’s USDT has been returned from escrow.');
      return MockResponse(200, o);
    });

    _on('GET', '/p2p/orders/:id/messages', (c) {
      final o = _order(c);
      return MockResponse(200, _db.p2pMessages[o['id']] ?? const []);
    });

    _on('POST', '/p2p/orders/:id/messages', (c) {
      final o = _order(c);
      final text = '${c.body['text'] ?? ''}'.trim();
      if (text.isEmpty) throw const MockError(400, 'empty_message', 'Type a message.');
      if (_p2pFinal.contains(o['status'])) throw const MockError(409, 'chat_closed', 'Chat is closed for this order.');
      final m = _msg(o['id'] as String, 'me', text.substring(0, math.min(1000, text.length)));
      _msg(o['id'] as String, 'counterparty', o['status'] == 'disputed' ? 'Support is reviewing this. Please share evidence in the dispute.' : 'Okay, noted.');
      return MockResponse(201, m);
    });

    _on('POST', '/p2p/orders/:id/proof', (c) {
      final o = _order(c);
      final f = c.form?.files.firstOrNull;
      if (f == null) throw const MockError(400, 'file_required', 'Choose a file.');
      if (f.length > 5 * 1024 * 1024) throw const MockError(413, 'file_too_large', 'Files must be 5 MB or smaller.');
      o['proofUploaded'] = true;
      o['updatedAt'] = nowIso();
      _msg(o['id'] as String, 'me', 'Payment proof: ${f.name}', 'mock://proof/${Uri.encodeComponent(f.name)}');
      return MockResponse(200, o);
    });

    _on('POST', '/p2p/orders/:id/dispute', (c) {
      final o = _order(c);
      if (o['status'] != 'paid') throw const MockError(409, 'invalid_state', 'You can open a dispute once the order is marked as paid.');
      final desc = '${c.body['description'] ?? ''}'.trim();
      if (desc.length < 10) throw const MockError(400, 'invalid_description', 'Describe what happened (at least 10 characters).', fieldErrors: {'description': 'Describe what happened (at least 10 characters).'});
      o
        ..['status'] = 'disputed'
        ..['dispute'] = {'id': newId('dsp'), 'reason': c.body['reason'] ?? 'other', 'description': desc, 'status': 'open', 'evidenceCount': 0, 'openedAt': nowIso()}
        ..['updatedAt'] = nowIso();
      _db.p2pSim.remove(o['id']);
      _msg(o['id'] as String, 'system', 'A dispute is open. The USDT stays in escrow until our team decides. We reply within 24 hours and resolve most disputes within 7 days.');
      _msg(o['id'] as String, 'support', 'Hi, I’m from NS Exchange support. Please upload your bank statement or payment screenshot showing the UTR.');
      return MockResponse(200, o);
    });

    _on('POST', '/p2p/orders/:id/dispute/evidence', (c) {
      final o = _order(c);
      final d = o['dispute'] as Map<String, dynamic>?;
      if (d == null) throw const MockError(404, 'not_found', 'Dispute not found.');
      final f = c.form?.files.firstOrNull;
      if (f == null) throw const MockError(400, 'file_required', 'Choose a file.');
      d['evidenceCount'] = (d['evidenceCount'] as int) + 1;
      if (d['status'] == 'open') d['status'] = 'under_review';
      o['updatedAt'] = nowIso();
      _msg(o['id'] as String, 'me', 'Evidence: ${f.name}', 'mock://evidence/${Uri.encodeComponent(f.name)}');
      return MockResponse(200, o);
    });

    // ---------------------------------------------------------------- OTC
    _on('POST', '/otc/access', (c) {
      final u = c.user;
      requireKyc(u);
      if (u.otcAccess != 'none') throw const MockError(409, 'already_applied', 'You have already applied for OTC access.');
      if (!(num_(c.body['expectedMonthlyVolumeInr']) >= _otcMinInr)) {
        throw const MockError(400, 'below_minimum', 'OTC is for trades of ₹25,00,000 or more.', fieldErrors: {'expectedMonthlyVolumeInr': 'OTC is for trades of ₹25,00,000 or more.'});
      }
      u.otcAccess = 'pending';
      return MockResponse(202, u.toPublic());
    });

    _on('GET', '/otc/requests', (c) => MockResponse(200, c.user.otcRequests));

    _on('POST', '/otc/requests', (c) {
      final u = c.user;
      requireKyc(u);
      if (u.otcAccess != 'approved') throw const MockError(403, 'otc_not_enabled', 'Your account does not have OTC desk access yet.');
      final b = c.body;
      if (!_otcAssets.contains(b['asset'])) throw const MockError(400, 'unsupported_asset', 'This coin is not available on the OTC desk.');
      final amount = num_(b['amount']);
      final inr = b['amountCurrency'] == 'INR' ? amount : amount * market.inrPrice('${b['asset']}');
      if (!(inr >= _otcMinInr)) throw const MockError(400, 'below_minimum', 'The OTC minimum is ₹25,00,000.', fieldErrors: {'amount': 'The OTC minimum is ₹25,00,000.'});
      if (!RegExp(r'^\+91[6-9]\d{9}$').hasMatch('${b['contactPhone'] ?? ''}')) {
        throw const MockError(400, 'invalid_phone', 'Enter a valid Indian mobile number.', fieldErrors: {'contactPhone': 'Enter a valid Indian mobile number.'});
      }
      final r = {...b, 'id': newId('otc'), 'status': 'submitted', 'createdAt': nowIso()};
      u.otcRequests.insert(0, r);
      return MockResponse(201, r);
    });

    // ---------------------------------------------------------------- content
    _on('GET', '/content/announcements', (c) {
      final list = [...content.announcements]..sort((a, b) {
          final p = (b['pinned'] == true ? 1 : 0) - (a['pinned'] == true ? 1 : 0);
          return p != 0 ? p : (b['publishedAt'] as String).compareTo(a['publishedAt'] as String);
        });
      return MockResponse(200, list);
    });
    _on('GET', '/content/announcements/:slug', (c) {
      final a = content.announcements.where((x) => x['slug'] == c.p('slug')).firstOrNull;
      if (a == null) throw const MockError(404, 'not_found', 'Announcement not found.');
      return MockResponse(200, a);
    });
    _on('GET', '/content/news', (c) => MockResponse(200, content.news));
    _on('GET', '/content/news/:slug', (c) {
      final n = content.news.where((x) => x['slug'] == c.p('slug')).firstOrNull;
      if (n == null) throw const MockError(404, 'not_found', 'Article not found.');
      return MockResponse(200, n);
    });
    _on('GET', '/support/articles', (c) {
      final q = (c.q('q') ?? '').toLowerCase();
      return MockResponse(200, q.isEmpty ? content.articles : content.articles.where((a) => '${a['title']}${a['summary']}${a['body']}'.toLowerCase().contains(q)).toList());
    });
    _on('POST', '/support/tickets', (c) {
      if ('${c.body['message'] ?? ''}'.trim().length < 10) throw const MockError(422, 'validation_failed', 'Tell us a bit more (at least 10 characters).', fieldErrors: {'message': 'Tell us a bit more (at least 10 characters).'});
      return MockResponse(201, {'ticketId': 'NSX-${100000 + _rng.nextInt(900000)}'});
    });
    _on('POST', '/institutional/enquiries', (c) => const MockResponse(202, {'ok': true}));
  }
}
