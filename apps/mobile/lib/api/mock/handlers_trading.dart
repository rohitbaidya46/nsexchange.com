part of 'mock_backend.dart';

const _taker = 0.0025;
const _maker = 0.002;

extension on MockBackend {
  List<Map<String, dynamic>> _priced(MockUser u) => [
        for (final b in u.balances)
          {
            ...b,
            'inrValue': ((num_(b['available']) + num_(b['inEscrow']) + num_(b['inOrders'])) * market.inrPrice(b['asset'] as String)).toStringAsFixed(2),
          },
      ];

  void _checkOtp(Map<String, dynamic> b) {
    if (b['totp'] != MockBackend.demoTotp) throw const MockError(400, 'invalid_totp', 'Incorrect authenticator code.', fieldErrors: {'totp': 'Incorrect authenticator code.'});
    if (b['otp'] != MockBackend.demoOtp) throw const MockError(400, 'invalid_otp', 'Incorrect email/SMS code.', fieldErrors: {'otp': 'Incorrect email/SMS code.'});
  }

  void _addTds(MockUser u, String reference, String symbol, double saleInr) {
    u.tds.insert(0, {
      'id': newId('tds'), 'ts': nowIso(), 'reference': reference, 'symbol': symbol,
      'saleValueInr': saleInr.toStringAsFixed(2), 'tdsInr': (saleInr * 0.01).toStringAsFixed(2), 'section': '194S',
    });
  }

  void _fillOrder(MockUser u, Map<String, dynamic> o, double price) {
    final parts = (o['symbol'] as String).split('-');
    final base = parts[0], quote = parts[1];
    final qty = num_(o['qty']);
    final notional = qty * price;
    final fee = notional * (o['type'] == 'market' ? _taker : _maker);
    final gst = fee * 0.18;
    final tds = o['side'] == 'sell' ? notional * 0.01 : 0.0;
    if (o['side'] == 'buy') {
      add(u, base, 'available', qty);
    } else {
      add(u, quote, 'available', notional - fee - gst - tds);
    }
    final at = nowIso();
    o
      ..['status'] = 'filled'
      ..['filledQty'] = o['qty']
      ..['avgPrice'] = price.toStringAsFixed(pairOf(o['symbol'] as String)!['priceDecimals'] as int)
      ..['fee'] = (fee + gst).toStringAsFixed(2)
      ..['feeAsset'] = quote
      ..['tds'] = tds.toStringAsFixed(2)
      ..['updatedAt'] = at;
    u.fills.insert(0, {
      'id': newId('fil'), 'orderId': o['id'], 'symbol': o['symbol'], 'side': o['side'], 'price': o['avgPrice'], 'qty': o['qty'],
      'quoteQty': notional.toStringAsFixed(2), 'fee': fee.toStringAsFixed(2), 'feeAsset': quote, 'gst': gst.toStringAsFixed(2),
      'tds': tds.toStringAsFixed(2), 'ts': at,
    });
    if (tds > 0) _addTds(u, 'TRD-${(o['id'] as String).toUpperCase()}', o['symbol'] as String, quote == 'INR' ? notional : notional * market.inrPrice('USDT'));
    notify(u, 'order_filled', 'Order filled', 'Your ${(o['symbol'] as String).replaceAll('-', '/')} ${o['side']} order was filled.', link: '/trade/${o['symbol']}');
  }

  void _registerTrading() {
    // ---------- public market data
    _on('GET', '/assets', (c) => MockResponse(200, assets));
    _on('GET', '/pairs', (c) => MockResponse(200, pairs));
    _on('GET', '/tickers', (c) => MockResponse(200, market.tickers()));
    _on('GET', '/orderbook/:symbol', (c) {
      if (pairOf(c.p('symbol')) == null) throw const MockError(404, 'unknown_pair', 'Unknown market');
      return MockResponse(200, market.book(c.p('symbol')));
    });
    _on('GET', '/trades/:symbol', (c) => MockResponse(200, market.trades(c.p('symbol'), 30)));
    _on('GET', '/candles/:symbol', (c) => MockResponse(200, market.candles(c.p('symbol'), c.q('interval') ?? '1h')));
    _on('GET', '/fees', (c) => const MockResponse(200, {
          'tiers': [
            {'tier': 1, 'minVolume30dInr': '0', 'maker': '0.0020', 'taker': '0.0025'},
            {'tier': 2, 'minVolume30dInr': '1000000', 'maker': '0.0018', 'taker': '0.0022'},
            {'tier': 3, 'minVolume30dInr': '5000000', 'maker': '0.0015', 'taker': '0.0020'},
            {'tier': 4, 'minVolume30dInr': '25000000', 'maker': '0.0010', 'taker': '0.0015'},
            {'tier': 5, 'minVolume30dInr': '100000000', 'maker': '0.0005', 'taker': '0.0010'},
          ],
          'gstRate': '0.18',
          'tdsRate': '0.01',
          'userTier': 1,
        }));
    _on('GET', '/travel-rule/vasps', (c) => MockResponse(200, content.vasps));

    // ---------- favourites
    _on('GET', '/favourites', (c) => MockResponse(200, c.user.favourites));
    _on('PUT', '/favourites/:symbol', (c) {
      final u = c.user;
      if (!u.favourites.contains(c.p('symbol'))) u.favourites.add(c.p('symbol'));
      return MockResponse(200, u.favourites);
    });
    _on('DELETE', '/favourites/:symbol', (c) {
      final u = c.user..favourites.remove(c.p('symbol'));
      return MockResponse(200, u.favourites);
    });

    // ---------- orders
    bool isOpen(Map<String, dynamic> o) => o['status'] == 'open' || o['status'] == 'partially_filled';
    _on('GET', '/orders/open', (c) => MockResponse(200, c.user.orders.where((o) => isOpen(o) && (c.q('symbol') == null || o['symbol'] == c.q('symbol'))).toList()));
    _on('GET', '/orders/history', (c) => page(c.user.orders.where((o) => !isOpen(o) && (c.q('symbol') == null || o['symbol'] == c.q('symbol'))).toList()));

    _on('POST', '/orders', (c) {
      final u = c.user;
      requireKyc(u);
      final b = c.body;
      final pair = pairOf('${b['symbol']}');
      if (pair == null) throw const MockError(404, 'unknown_pair', 'Unknown market');
      final symbol = pair['symbol'] as String;
      final last = market.last(symbol);
      final type = '${b['type']}';
      final side = '${b['side']}';
      final price = type == 'market' ? last : num_(b['price']);
      var qty = num_(b['qty']);
      if (type == 'market' && side == 'buy' && b['quoteQty'] != null) qty = num_(b['quoteQty']) / last;
      if (!(qty > 0) || !(price > 0)) throw const MockError(422, 'invalid_order', 'Enter a valid price and amount.');
      if (qty * price < num_(pair['minNotional'])) throw MockError(422, 'min_notional', 'Minimum order value is ${pair['minNotional']} ${pair['quote']}.');
      final spendAsset = side == 'buy' ? pair['quote'] as String : pair['base'] as String;
      final spend = side == 'buy' ? qty * price * (1 + _taker * 1.18) : qty;
      if (available(u, spendAsset) + 1e-9 < spend) throw MockError(422, 'insufficient_balance', 'Insufficient $spendAsset balance.');
      final pd = pair['priceDecimals'] as int;
      final at = nowIso();
      final o = <String, dynamic>{
        'id': newId('ord'), 'clientOrderId': b['clientOrderId'] ?? newId('c'), 'symbol': symbol, 'side': side, 'type': type,
        'price': type == 'market' ? null : price.toStringAsFixed(pd),
        'stopPrice': b['stopPrice'] == null ? null : num_(b['stopPrice']).toStringAsFixed(pd),
        'qty': qty.toStringAsFixed(pair['qtyDecimals'] as int), 'filledQty': '0', 'avgPrice': null, 'status': 'open',
        'fee': '0', 'feeAsset': pair['quote'], 'tds': '0', 'createdAt': at, 'updatedAt': at,
      };
      add(u, spendAsset, 'available', -spend);
      final marketable = type == 'market' || (type == 'limit' && ((side == 'buy' && price >= last) || (side == 'sell' && price <= last)));
      if (marketable) {
        _fillOrder(u, o, type == 'market' ? last : price);
      } else {
        add(u, spendAsset, 'inOrders', spend);
      }
      u.orders.insert(0, o);
      emitOrder(o);
      return MockResponse(201, o);
    });

    _on('DELETE', '/orders/:id', (c) {
      final u = c.user;
      final o = u.orders.where((x) => x['id'] == c.p('id')).firstOrNull;
      if (o == null) throw const MockError(404, 'not_found', 'Order not found');
      if (o['status'] != 'open') throw const MockError(409, 'not_open', 'Order is no longer open.');
      final parts = (o['symbol'] as String).split('-');
      final spendAsset = o['side'] == 'buy' ? parts[1] : parts[0];
      final locked = o['side'] == 'buy' ? num_(o['qty']) * num_(o['price']) * (1 + _taker * 1.18) : num_(o['qty']);
      add(u, spendAsset, 'inOrders', -locked);
      add(u, spendAsset, 'available', locked);
      o['status'] = 'cancelled';
      o['updatedAt'] = nowIso();
      emitOrder(o);
      return MockResponse(200, o);
    });

    // ---------- wallet
    _on('GET', '/wallet/balances', (c) => MockResponse(200, _priced(c.user)));

    _on('GET', '/wallet/inr/deposit-details', (c) {
      final u = c.user;
      requireKyc(u);
      return MockResponse(200, {
        'beneficiaryName': 'Nuvsera Technology Pvt Ltd',
        'virtualAccountNumber': 'NSXE${u.id.replaceAll(RegExp(r'\D'), '').padRight(10, '7').substring(0, 10)}',
        'ifsc': 'YESB0CMSNOC',
        'bankName': 'Yes Bank',
        'modes': ['IMPS', 'NEFT', 'RTGS'],
        'minDeposit': '100',
        'linkedBank': u.kyc['bank'],
      });
    });

    _on('POST', '/wallet/inr/deposits', (c) {
      final u = c.user;
      final utr = '${c.body['utr'] ?? ''}'.trim().toUpperCase();
      if (!RegExp(r'^[A-Z0-9]{12,22}$').hasMatch(utr)) throw const MockError(422, 'invalid_utr', 'Enter the 12–22 character UTR from your bank.', fieldErrors: {'utr': 'Enter the 12–22 character UTR from your bank.'});
      if (u.deposits.any((d) => d['reference'] == utr)) throw const MockError(409, 'duplicate_utr', 'This UTR has already been submitted.', fieldErrors: {'utr': 'This UTR has already been submitted.'});
      final d = {'id': newId('dep'), 'asset': 'INR', 'network': null, 'amount': num_(c.body['amount']).toStringAsFixed(2), 'status': 'pending', 'reference': utr, 'createdAt': nowIso()};
      u.deposits.insert(0, d);
      return MockResponse(201, d);
    });

    _on('GET', '/wallet/inr/withdraw-info', (c) {
      final u = c.user;
      requireKyc(u);
      return MockResponse(200, {'fee': '10.00', 'minAmount': '100.00', 'maxDaily': '1000000.00', 'processingTime': 'Usually within 2 hours (IMPS). NEFT on bank working days.', 'bank': u.kyc['bank']});
    });

    _on('POST', '/wallet/inr/withdrawals', (c) {
      final u = c.user;
      requireKyc(u);
      _requireReauth(c);
      _checkOtp(c.body);
      final amt = num_(c.body['amount']);
      if (!(amt >= 100)) throw const MockError(422, 'below_minimum', 'The minimum withdrawal is ₹100.', fieldErrors: {'amount': 'The minimum withdrawal is ₹100.'});
      if (available(u, 'INR') < amt) throw const MockError(422, 'insufficient_balance', 'Insufficient INR balance.', fieldErrors: {'amount': 'Insufficient INR balance.'});
      final bank = u.kyc['bank'] as Map<String, dynamic>?;
      if (bank == null || bank['id'] != c.body['bankAccountId']) throw const MockError(400, 'bank_not_verified', 'Withdrawals go only to your own verified bank account.');
      add(u, 'INR', 'available', -amt);
      final w = {'id': newId('wd'), 'asset': 'INR', 'network': null, 'amount': amt.toStringAsFixed(2), 'fee': '10.00', 'tds': '0', 'destination': '${bank['bankName']} ••••${bank['accountLast4']}', 'status': 'processing', 'reference': null, 'createdAt': nowIso()};
      u.withdrawals.insert(0, w);
      notify(u, 'withdrawal_sent', 'INR withdrawal started', 'Your withdrawal to ${bank['bankName']} ••••${bank['accountLast4']} is being processed.', link: '/history?tab=withdrawals');
      return MockResponse(201, w);
    });

    _on('GET', '/wallet/crypto/:asset/address', (c) {
      final u = c.user;
      requireKyc(u);
      final asset = assets.where((a) => a['symbol'] == c.p('asset')).firstOrNull;
      final network = (asset?['networks'] as List<Map<String, dynamic>>?)?.where((n) => n['id'] == c.q('network')).firstOrNull;
      if (asset == null || network == null) throw const MockError(404, 'not_found', 'Unknown asset or network');
      const addr = {'BTC': 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh', 'TRC20': 'TXYZopYRdj2D9XRtbG411XZZ3kM5VkAeBf'};
      return MockResponse(200, {
        'asset': asset['symbol'],
        'network': network['id'],
        'address': addr[network['id']] ?? '0x3f5CE5FBFe3E9af3971dD833D26bA9b5C936f0bE',
        'memo': network['requiresMemo'] == true ? '${100000 + (int.tryParse(u.id.replaceAll(RegExp(r'\D'), '')) ?? 4242)}' : null,
        'confirmations': network['confirmations'],
        'minDeposit': network['minDeposit'],
      });
    });

    _on('POST', '/wallet/ownership-proofs', (c) {
      c.user;
      if (c.form?.files.isEmpty ?? true) throw const MockError(400, 'file_required', 'Choose a file.');
      return MockResponse(200, {'fileId': newId('proof')});
    });

    _on('POST', '/wallet/crypto/withdrawals', (c) {
      final u = c.user;
      requireKyc(u);
      _requireReauth(c);
      final b = c.body;
      _checkOtp(b);
      final network = (assets.where((a) => a['symbol'] == b['asset']).firstOrNull?['networks'] as List<Map<String, dynamic>>?)?.where((n) => n['id'] == b['network']).firstOrNull;
      if (network == null) throw const MockError(404, 'not_found', 'Unknown network');
      if (b['travelRule'] == null) throw const MockError(422, 'travel_rule_required', 'Travel Rule information is required.');
      final address = '${b['address'] ?? ''}'.trim();
      final re = network['addressRegex'] as String?;
      if (re != null && !RegExp(re).hasMatch(address)) throw MockError(422, 'invalid_address', 'This is not a valid ${network['name']} address.', fieldErrors: {'address': 'This is not a valid ${network['name']} address.'});
      final amt = num_(b['amount']);
      final asset = '${b['asset']}';
      if (!(amt >= num_(network['minWithdraw']))) throw MockError(422, 'below_minimum', 'The minimum is ${network['minWithdraw']} $asset.', fieldErrors: {'amount': 'The minimum is ${network['minWithdraw']} $asset.'});
      if (available(u, asset) < amt) throw MockError(422, 'insufficient_balance', 'Insufficient $asset balance.', fieldErrors: {'amount': 'Insufficient $asset balance.'});
      add(u, asset, 'available', -amt);
      if (b['saveToWhitelist'] == true && !u.whitelist.any((w) => w['address'] == address)) {
        final label = '${b['whitelistLabel'] ?? ''}'.trim();
        u.whitelist.add({'id': newId('wl'), 'asset': asset, 'network': b['network'], 'address': address, 'memo': b['memo'], 'label': label.isEmpty ? '$asset address' : label, 'createdAt': nowIso()});
      }
      final w = {'id': newId('wd'), 'asset': asset, 'network': b['network'], 'amount': '$amt', 'fee': network['withdrawFee'], 'tds': '0', 'destination': '${address.substring(0, math.min(6, address.length))}…${address.substring(math.max(0, address.length - 4))}', 'status': 'pending', 'reference': null, 'createdAt': nowIso()};
      u.withdrawals.insert(0, w);
      notify(u, 'withdrawal_sent', '$asset withdrawal requested', 'Your $asset withdrawal is being processed. We will notify you when it is sent.', link: '/history?tab=withdrawals');
      return MockResponse(201, w);
    });

    _on('GET', '/wallet/whitelist', (c) => MockResponse(200, c.user.whitelist));
    _on('DELETE', '/wallet/whitelist/:id', (c) {
      final u = c.user;
      u.whitelist.removeWhere((w) => w['id'] == c.p('id'));
      return MockResponse.noContent;
    });

    // ---------- history & reports
    _on('GET', '/history/trades', (c) => page(inRange(c.user.fills, c.req.query)));
    _on('GET', '/history/deposits', (c) => page(inRange(c.user.deposits, c.req.query)));
    _on('GET', '/history/withdrawals', (c) => page(inRange(c.user.withdrawals, c.req.query)));
    _on('GET', '/history/tds', (c) => page(inRange(c.user.tds, c.req.query)));

    _on('GET', '/reports/:kind', (c) {
      final u = c.user;
      final kind = c.p('kind');
      if (c.q('format') == 'csv') {
        final rows = switch (kind) {
          'tds' => ['Date,Reference,Market,Sale value (INR),TDS (INR)', for (final t in u.tds) '${t['ts']},${t['reference']},${t['symbol']},${t['saleValueInr']},${t['tdsInr']}'],
          _ => ['Date,Market,Side,Price,Quantity,Fee,GST,TDS', for (final f in u.fills) '${f['ts']},${f['symbol']},${f['side']},${f['price']},${f['qty']},${f['fee']},${f['gst']},${f['tds']}'],
        };
        return MockResponse(200, null, Uint8List.fromList(utf8.encode(rows.join('\n'))), 'text/csv');
      }
      final title = kind == 'tax-statement' ? 'Annual tax statement FY ${c.q('fy') ?? ''}' : '$kind report';
      return MockResponse(200, null, minimalPdf(title), 'application/pdf');
    });
  }
}
