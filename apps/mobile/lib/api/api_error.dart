import 'package:dio/dio.dart';

/// A failed API call, with the server's machine-readable code and a message safe to show.
class ApiException implements Exception {
  const ApiException({
    required this.status,
    required this.code,
    required this.message,
    this.fieldErrors = const {},
    this.retryAfterSec,
  });

  /// HTTP status, or 0 when the request never reached the server.
  final int status;
  final String code;
  final String message;
  final Map<String, String> fieldErrors;
  final num? retryAfterSec;

  bool get isOffline => status == 0;
  bool get isUnauthorized => status == 401;
  bool get needsKyc => code == 'kyc_required';
  bool get needsReauth => code == 'reauth_required';
  bool get isExpiredQuote => status == 410 || code == 'quote_expired';

  String? field(String name) => fieldErrors[name];

  static ApiException from(Object error) {
    if (error is ApiException) return error;
    if (error is DioException) {
      if (error.error is ApiException) return error.error! as ApiException;
      final r = error.response;
      final data = r?.data;
      if (r != null && data is Map) {
        return ApiException(
          status: r.statusCode ?? 0,
          code: '${data['code'] ?? 'error'}',
          message: '${data['message'] ?? 'Something went wrong. Please try again.'}',
          fieldErrors: (data['fieldErrors'] as Map?)?.map((k, v) => MapEntry('$k', '$v')) ?? const {},
          retryAfterSec: data['retryAfterSec'] as num?,
        );
      }
      if (r != null) {
        return ApiException(status: r.statusCode ?? 0, code: 'http_${r.statusCode}', message: 'Something went wrong. Please try again.');
      }
      return switch (error.type) {
        DioExceptionType.badCertificate => const ApiException(
            status: 0,
            code: 'insecure_connection',
            message: 'We could not verify a secure connection to NS Exchange. Check your network (public Wi‑Fi can cause this) and try again.',
          ),
        DioExceptionType.cancel => const ApiException(status: 0, code: 'cancelled', message: 'Cancelled.'),
        _ => const ApiException(status: 0, code: 'offline', message: 'You appear to be offline. Check your connection and try again.'),
      };
    }
    return ApiException(status: 0, code: 'client_error', message: '$error');
  }

  @override
  String toString() => 'ApiException($status $code: $message)';
}
