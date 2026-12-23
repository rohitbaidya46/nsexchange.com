import 'dart:async';
import 'dart:convert';
import 'dart:math' as math;

import 'package:web_socket_channel/io.dart';

/// Connection state shown in the UI (offline / reconnecting banner).
enum WsStatus { idle, connecting, open, reconnecting, closed }

/// A connected socket. Real sockets use web_socket_channel; mock mode plugs in MockWsConnection.
abstract class WsConnection {
  Stream<dynamic> get stream;
  void send(String data);
  Future<void> close();
}

class _IoConnection implements WsConnection {
  _IoConnection(this._ch);
  final IOWebSocketChannel _ch;
  @override
  Stream<dynamic> get stream => _ch.stream;
  @override
  void send(String data) => _ch.sink.add(data);
  @override
  Future<void> close() => _ch.sink.close();
}

typedef WsConnector = Future<WsConnection> Function(Uri url);

Future<WsConnection> ioConnector(Uri url) async {
  final ch = IOWebSocketChannel.connect(url, pingInterval: const Duration(seconds: 20), connectTimeout: const Duration(seconds: 10));
  await ch.ready;
  return _IoConnection(ch);
}

/// One shared socket for the whole app. Follows packages/api-spec/asyncapi.yaml:
/// ref-counted channel subscriptions, heartbeat, exponential backoff with jitter
/// (1 s → 30 s), and resubscribe after reconnect.
class MarketSocket {
  MarketSocket({required this.url, required this.connector, this.token, math.Random? random}) : _rng = random ?? math.Random();

  final String url;
  final WsConnector connector;

  /// Access token for private channels (orders, balances, p2p, notifications).
  Future<String?> Function()? token;
  final math.Random _rng;

  final _listeners = <String, Set<void Function(Object?)>>{};
  final _status = StreamController<WsStatus>.broadcast();
  WsConnection? _conn;
  StreamSubscription<dynamic>? _sub;
  Timer? _reconnect;
  Timer? _heartbeat;
  int attempts = 0;
  bool _closing = false;
  bool _connecting = false;
  WsStatus status = WsStatus.idle;

  Stream<WsStatus> get statusStream => _status.stream;

  void _set(WsStatus s) {
    if (status == s) return;
    status = s;
    _status.add(s);
  }

  /// Subscribe to a channel; returns an unsubscribe function.
  void Function() subscribe(String channel, void Function(Object? data) fn) {
    final set = _listeners.putIfAbsent(channel, () => {});
    final isNew = set.isEmpty;
    set.add(fn);
    if (isNew) _send({'op': 'subscribe', 'channels': [channel]});
    _connect();
    return () {
      final s = _listeners[channel];
      if (s == null) return;
      s.remove(fn);
      if (s.isEmpty) {
        _listeners.remove(channel);
        _send({'op': 'unsubscribe', 'channels': [channel]});
      }
      if (_listeners.isEmpty) close();
    };
  }

  /// A typed stream for one channel.
  Stream<Object?> channel(String channel) {
    late StreamController<Object?> c;
    void Function()? unsub;
    c = StreamController<Object?>(
      onListen: () => unsub = subscribe(channel, c.add),
      onCancel: () => unsub?.call(),
    );
    return c.stream;
  }

  Future<void> _connect() async {
    if (_conn != null || _connecting) return;
    _connecting = true;
    _closing = false;
    _set(attempts > 0 ? WsStatus.reconnecting : WsStatus.connecting);
    try {
      final t = await token?.call();
      final uri = Uri.parse(url);
      final conn = await connector(t == null ? uri : uri.replace(queryParameters: {...uri.queryParameters, 'token': t}));
      _connecting = false;
      if (_closing || _listeners.isEmpty) {
        await conn.close();
        return;
      }
      _conn = conn;
      attempts = 0;
      _set(WsStatus.open);
      _sub = conn.stream.listen(_onMessage, onDone: _onClosed, onError: (_) => _onClosed(), cancelOnError: true);
      if (_listeners.isNotEmpty) _send({'op': 'subscribe', 'channels': _listeners.keys.toList()});
      _heartbeat = Timer.periodic(const Duration(seconds: 20), (_) => _send({'op': 'ping'}));
    } catch (_) {
      _connecting = false;
      _scheduleReconnect();
    }
  }

  void _onMessage(dynamic raw) {
    if (raw is! String) return;
    final Object? msg;
    try {
      msg = jsonDecode(raw);
    } on FormatException {
      return;
    }
    if (msg is Map && msg['ch'] is String) {
      for (final l in [...?_listeners[msg['ch']]]) {
        l(msg['data']);
      }
    }
  }

  void _onClosed() {
    _heartbeat?.cancel();
    _sub?.cancel();
    _sub = null;
    _conn = null;
    if (_closing || _listeners.isEmpty) {
      _set(WsStatus.closed);
      return;
    }
    _scheduleReconnect();
  }

  /// Delay for the n-th retry: 1 s, 2 s, 4 s … capped at 30 s, ±25% jitter.
  Duration backoff(int attempt) {
    final base = math.min(30000, 500 * math.pow(2, math.min(attempt, 6)).toInt());
    return Duration(milliseconds: (base * (0.75 + _rng.nextDouble() * 0.5)).round());
  }

  void _scheduleReconnect() {
    attempts += 1;
    _set(WsStatus.reconnecting);
    _reconnect?.cancel();
    _reconnect = Timer(backoff(attempts), _connect);
  }

  void _send(Map<String, Object?> msg) => _conn?.send(jsonEncode(msg));

  /// Reconnect straight away, e.g. when the network comes back or the app resumes.
  void retryNow() {
    if (status == WsStatus.open || _listeners.isEmpty) return;
    _reconnect?.cancel();
    attempts = math.max(1, attempts);
    _connect();
  }

  /// Reconnect so private channels pick up a new token (after login / logout).
  void reconnect() {
    final c = _conn;
    if (c == null) return;
    c.close();
  }

  void close() {
    _closing = true;
    _reconnect?.cancel();
    _heartbeat?.cancel();
    _sub?.cancel();
    _sub = null;
    _conn?.close();
    _conn = null;
    _set(WsStatus.closed);
  }

  void dispose() {
    close();
    _status.close();
  }
}
