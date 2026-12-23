import 'dart:async';
import 'dart:convert';

import '../ws_client.dart';
import 'mock_backend.dart';

/// In-app stand-in for stream.ns.exchange: answers subscribe/unsubscribe/ping and pushes
/// channel data from the mock backend once a second, the way the real server would.
class MockWsConnection implements WsConnection {
  MockWsConnection(this.backend, this.token, {this.interval = const Duration(seconds: 1)}) {
    _timer = Timer.periodic(interval, (_) => _tick());
    _orders = backend.orderEvents.listen((o) {
      if (_subs.contains('orders')) _push('orders', o);
      if (_subs.contains('balances')) _push('balances', backend.streamPayload('balances', token: token));
    });
  }

  final MockBackend backend;
  final String? token;
  final Duration interval;
  final _out = StreamController<dynamic>();
  final _subs = <String>{};
  late final Timer _timer;
  late final StreamSubscription<Map<String, dynamic>> _orders;
  String? _lastNotificationId;

  @override
  Stream<dynamic> get stream => _out.stream;

  void _push(String ch, Object? data) {
    if (data != null && !_out.isClosed) _out.add(jsonEncode({'ch': ch, 'data': data}));
  }

  void _tick() {
    backend.market.step();
    for (final ch in _subs.toList()) {
      if (ch == 'notifications') {
        final n = backend.latestNotification(token);
        if (n != null && n['id'] != _lastNotificationId) {
          if (_lastNotificationId != null) _push(ch, n);
          _lastNotificationId = n['id'] as String;
        }
        continue;
      }
      if (ch == 'orders' || ch == 'balances') continue; // pushed on change
      _push(ch, backend.streamPayload(ch, token: token));
    }
  }

  @override
  void send(String data) {
    final msg = jsonDecode(data) as Map<String, dynamic>;
    switch (msg['op']) {
      case 'ping':
        if (!_out.isClosed) _out.add(jsonEncode({'op': 'pong'}));
      case 'subscribe':
        for (final ch in (msg['channels'] as List).cast<String>()) {
          _subs.add(ch);
          if (ch == 'notifications') _lastNotificationId = backend.latestNotification(token)?['id'] as String?;
          if (ch == 'balances') _push(ch, backend.streamPayload(ch, token: token));
          if (ch != 'orders' && ch != 'notifications' && ch != 'balances') _push(ch, backend.streamPayload(ch, token: token));
        }
      case 'unsubscribe':
        _subs.removeAll((msg['channels'] as List).cast<String>());
    }
  }

  @override
  Future<void> close() async {
    _timer.cancel();
    await _orders.cancel();
    await _out.close();
  }
}

WsConnector mockConnector(MockBackend backend) => (url) async => MockWsConnection(backend, url.queryParameters['token']);
