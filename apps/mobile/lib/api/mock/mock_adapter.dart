import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';

import 'mock_backend.dart';

/// Answers every Dio request from [MockBackend] instead of the network.
class MockAdapter implements HttpClientAdapter {
  MockAdapter(this.backend);
  final MockBackend backend;

  @override
  Future<ResponseBody> fetch(RequestOptions o, Stream<Uint8List>? requestStream, Future<void>? cancelFuture) async {
    // Drain the encoded body so Dio's stream completes; the backend reads the original object.
    if (requestStream != null) await requestStream.drain<void>();
    final path = Uri.parse(o.path.startsWith('http') ? o.path : '${o.baseUrl}${o.path}').path.replaceFirst(RegExp(r'^/api'), '');
    final body = switch (o.data) {
      FormData f => MockForm(
          fields: {for (final e in f.fields) e.key: e.value},
          files: [for (final e in f.files) MockFile(e.key, e.value.filename ?? 'file', e.value.length)],
        ),
      Map<String, dynamic> m => m,
      String s when s.isNotEmpty => jsonDecode(s),
      _ => null,
    };
    final auth = '${o.headers['Authorization'] ?? ''}';
    final res = await backend.handle(MockRequest(
      method: o.method.toUpperCase(),
      path: path,
      query: o.queryParameters.map((k, v) => MapEntry(k, '$v')),
      body: body,
      token: auth.startsWith('Bearer ') ? auth.substring(7) : null,
      reauthToken: o.headers['X-Reauth-Token'] as String?,
    ));
    if (res.bytes != null) {
      return ResponseBody.fromBytes(res.bytes!, res.status, headers: {
        Headers.contentTypeHeader: [res.contentType ?? 'application/octet-stream'],
      });
    }
    return ResponseBody.fromString(
      res.data == null ? '' : jsonEncode(res.data),
      res.status,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }

  @override
  void close({bool force = false}) {}
}
