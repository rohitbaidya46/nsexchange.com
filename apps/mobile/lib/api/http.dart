import 'dart:async';

import 'package:dio/dio.dart';

import '../config/env.dart';
import '../core/security/pinning.dart';
import 'api_error.dart';
import 'generated/models.g.dart';
import 'mock/mock_adapter.dart';
import 'mock/mock_backend.dart';
import 'token_store.dart';

/// Builds the app's Dio: base URL, bearer auth with one refresh retry, error mapping,
/// certificate pinning (real network) or the in-app mock backend (mock mode).
Dio buildDio({
  required AppEnv env,
  required TokenStore tokens,
  required String Function() locale,
  required void Function() onSessionExpired,
  MockBackend? mock,
}) {
  final dio = Dio(BaseOptions(
    baseUrl: env.apiBaseUrl,
    connectTimeout: const Duration(seconds: 15),
    receiveTimeout: const Duration(seconds: 30),
    contentType: Headers.jsonContentType,
    responseType: ResponseType.json,
    headers: {'X-Client': 'mobile', 'Accept': 'application/json'},
  ));

  if (env.useMocks) {
    dio.httpClientAdapter = MockAdapter(mock ?? MockBackend());
  } else if (env.certificatePins.isNotEmpty) {
    dio.httpClientAdapter = pinnedAdapter(env.certificatePins);
  }

  dio.interceptors.add(_AuthInterceptor(dio, tokens, locale, onSessionExpired));
  return dio;
}

class _AuthInterceptor extends QueuedInterceptor {
  _AuthInterceptor(this._dio, this._tokens, this._locale, this._onExpired);

  final Dio _dio;
  final TokenStore _tokens;
  final String Function() _locale;
  final void Function() _onExpired;

  static const _retried = 'ns.retried';

  @override
  Future<void> onRequest(RequestOptions o, RequestInterceptorHandler h) async {
    o.headers['Accept-Language'] = _locale();
    final t = await _tokens.read();
    if (t != null) o.headers['Authorization'] = 'Bearer ${t.accessToken}';
    h.next(o);
  }

  @override
  Future<void> onError(DioException e, ErrorInterceptorHandler h) async {
    final isRefresh = e.requestOptions.path.endsWith('/auth/token/refresh');
    if (e.response?.statusCode == 401 && !isRefresh && e.requestOptions.extra[_retried] != true) {
      final t = await _tokens.read();
      if (t != null) {
        try {
          final r = await _dio.post<dynamic>('/auth/token/refresh', data: {'refreshToken': t.refreshToken});
          final fresh = AuthTokens.fromJson(r.data as Map<String, dynamic>);
          await _tokens.write(fresh);
          final retry = e.requestOptions
            ..extra[_retried] = true
            ..headers['Authorization'] = 'Bearer ${fresh.accessToken}';
          return h.resolve(await _dio.fetch<dynamic>(retry));
        } catch (_) {
          await _tokens.clear();
          _onExpired();
        }
      }
    }
    h.next(DioException(
      requestOptions: e.requestOptions,
      response: e.response,
      type: e.type,
      error: ApiException.from(e),
      message: e.message,
    ));
  }
}
