import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import 'generated/models.g.dart';

/// Where the bearer tokens live. Production uses the Android Keystore / iOS Keychain.
abstract class TokenStore {
  Future<AuthTokens?> read();
  Future<void> write(AuthTokens tokens);
  Future<void> clear();
}

class SecureTokenStore implements TokenStore {
  SecureTokenStore([FlutterSecureStorage? storage])
      : _s = storage ??
            const FlutterSecureStorage(
              // Keychain item is readable only while the device is unlocked and never leaves it in backups.
              iOptions: IOSOptions(accessibility: KeychainAccessibility.first_unlock_this_device),
            );

  final FlutterSecureStorage _s;
  static const _access = 'ns.access';
  static const _refresh = 'ns.refresh';
  static const _expires = 'ns.access_expires';

  AuthTokens? _cache;

  @override
  Future<AuthTokens?> read() async {
    if (_cache != null) return _cache;
    final values = await Future.wait([_s.read(key: _access), _s.read(key: _refresh), _s.read(key: _expires)]);
    if (values.any((v) => v == null)) return null;
    return _cache = AuthTokens(accessToken: values[0]!, refreshToken: values[1]!, accessExpiresAt: values[2]!);
  }

  @override
  Future<void> write(AuthTokens t) async {
    _cache = t;
    await Future.wait([
      _s.write(key: _access, value: t.accessToken),
      _s.write(key: _refresh, value: t.refreshToken),
      _s.write(key: _expires, value: t.accessExpiresAt),
    ]);
  }

  @override
  Future<void> clear() async {
    _cache = null;
    await Future.wait([_s.delete(key: _access), _s.delete(key: _refresh), _s.delete(key: _expires)]);
  }
}

/// In-memory store for tests and mock-only runs.
class MemoryTokenStore implements TokenStore {
  AuthTokens? _t;
  @override
  Future<AuthTokens?> read() async => _t;
  @override
  Future<void> write(AuthTokens tokens) async => _t = tokens;
  @override
  Future<void> clear() async => _t = null;
}
