import 'package:clock/clock.dart' as clk;
import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../api/api_error.dart';
import '../api/generated/api.g.dart';
import '../api/generated/models.g.dart';
import '../api/http.dart';
import '../api/mock/mock_backend.dart';
import '../api/mock/mock_ws.dart';
import '../api/token_store.dart';
import '../api/ws_client.dart';
import '../core/security/device_security.dart';
import '../config/env.dart';

/// Overridden in main() / tests.
final envProvider = Provider<AppEnv>((ref) => throw UnimplementedError('envProvider must be overridden'));
final prefsProvider = Provider<SharedPreferences>((ref) => throw UnimplementedError('prefsProvider must be overridden'));
final tokenStoreProvider = Provider<TokenStore>((ref) => SecureTokenStore());

/// The in-app backend used when env.useMocks is on.
final mockBackendProvider = Provider<MockBackend>((ref) {
  final env = ref.watch(envProvider);
  return MockBackend(comingSoon: env.comingSoonDefault, launchAt: env.launchAt);
});

// ------------------------------------------------------------------ preferences

class LocaleNotifier extends Notifier<Locale> {
  static const _key = 'ns.locale';
  @override
  Locale build() => Locale(ref.watch(prefsProvider).getString(_key) ?? 'en');

  void set(Locale l) {
    state = l;
    ref.read(prefsProvider).setString(_key, l.languageCode);
  }
}

final localeProvider = NotifierProvider<LocaleNotifier, Locale>(LocaleNotifier.new);

class ThemeModeNotifier extends Notifier<ThemeMode> {
  static const _key = 'ns.theme';
  @override
  ThemeMode build() => ThemeMode.values.byName(ref.watch(prefsProvider).getString(_key) ?? ThemeMode.dark.name);

  void set(ThemeMode m) {
    state = m;
    ref.read(prefsProvider).setString(_key, m.name);
  }
}

final themeModeProvider = NotifierProvider<ThemeModeNotifier, ThemeMode>(ThemeModeNotifier.new);

class BiometricPrefNotifier extends Notifier<bool> {
  static const _key = 'ns.biometric';
  @override
  bool build() => ref.watch(prefsProvider).getBool(_key) ?? false;

  void set(bool v) {
    state = v;
    ref.read(prefsProvider).setBool(_key, v);
  }
}

/// Unlock the app with fingerprint / Face ID when it returns from the background.
final biometricEnabledProvider = NotifierProvider<BiometricPrefNotifier, bool>(BiometricPrefNotifier.new);

// ------------------------------------------------------------------ network

/// Fires when the server rejects our tokens and refresh fails.
final sessionExpiredProvider = Provider<StreamController<void>>((ref) {
  final c = StreamController<void>.broadcast();
  ref.onDispose(c.close);
  return c;
});

final dioProvider = Provider<Dio>((ref) {
  final env = ref.watch(envProvider);
  return buildDio(
    env: env,
    tokens: ref.watch(tokenStoreProvider),
    locale: () => ref.read(localeProvider).languageCode,
    onSessionExpired: () => ref.read(sessionExpiredProvider).add(null),
    mock: env.useMocks ? ref.watch(mockBackendProvider) : null,
  );
});

final apiProvider = Provider<NsApi>((ref) => NsApi(ref.watch(dioProvider)));

// ------------------------------------------------------------------ remote config & launch gate

/// Remote config and the offset between the server clock and this device.
class RemoteState {
  const RemoteState(this.config, this.clockOffset);
  final AppConfig config;
  final Duration clockOffset;

  DateTime get launchAt => DateTime.parse(config.launchAt).toUtc();
}

final remoteProvider = FutureProvider<RemoteState>((ref) async {
  final api = ref.watch(apiProvider);
  final env = ref.watch(envProvider);
  try {
    final sent = clk.clock.now().toUtc();
    final results = await Future.wait([api.getConfig(), api.getTime()]);
    final received = clk.clock.now().toUtc();
    final server = DateTime.parse((results[1] as ServerTime).now).toUtc();
    // Assume the server stamped the time halfway through the round trip.
    final local = sent.add(received.difference(sent) ~/ 2);
    return RemoteState(results[0] as AppConfig, server.difference(local));
  } catch (_) {
    // Offline or config down: fail safe to the build-time defaults (Coming soon on).
    return RemoteState(
      AppConfig(
        comingSoon: env.comingSoonDefault,
        launchAt: env.launchAt.toIso8601String(),
        features: const AppConfigFeatures(spot: true, swap: true, sell: true, p2p: true, otc: true),
        otcMinInr: '2500000',
        swapQuoteTtlSec: 12,
        minAppVersion: const AppConfigMinAppVersion(ios: '1.0.0', android: '1.0.0'),
      ),
      Duration.zero,
    );
  }
});

/// Server-corrected "now", ticking every second.
final clockProvider = StreamProvider<DateTime>((ref) async* {
  final offset = ref.watch(remoteProvider).value?.clockOffset ?? Duration.zero;
  yield clk.clock.now().toUtc().add(offset);
  yield* Stream.periodic(const Duration(seconds: 1), (_) => clk.clock.now().toUtc().add(offset));
});

/// True while the Coming soon gate is on: remote config says so and launch time hasn't passed.
/// Flips to false at zero without a restart, because it watches the ticking clock.
final comingSoonProvider = Provider<bool>((ref) {
  final remote = ref.watch(remoteProvider).value;
  if (remote == null) return ref.watch(envProvider).comingSoonDefault;
  if (!remote.config.comingSoon) return false;
  final now = ref.watch(clockProvider).value ?? clk.clock.now().toUtc();
  return now.isBefore(remote.launchAt);
});

// ------------------------------------------------------------------ session

/// The signed-in user, or null. Loads /me on start when tokens exist.
class SessionNotifier extends AsyncNotifier<User?> {
  @override
  Future<User?> build() async {
    final sub = ref.read(sessionExpiredProvider).stream.listen((_) => state = const AsyncData(null));
    ref.onDispose(sub.cancel);
    final tokens = await ref.read(tokenStoreProvider).read();
    if (tokens == null) return null;
    try {
      return await ref.read(apiProvider).getMe();
    } on DioException catch (e) {
      final err = ApiException.from(e);
      if (err.isUnauthorized) {
        await ref.read(tokenStoreProvider).clear();
        return null;
      }
      rethrow;
    }
  }

  /// Completes a login/sign-up challenge that reached step "done".
  Future<void> signedIn(AuthChallenge c) async {
    if (c.tokens != null) await ref.read(tokenStoreProvider).write(c.tokens!);
    state = AsyncData(c.user ?? await ref.read(apiProvider).getMe());
  }

  Future<void> refresh() async {
    state = AsyncData(await ref.read(apiProvider).getMe());
  }

  void setUser(User u) => state = AsyncData(u);

  Future<void> logout() async {
    try {
      await ref.read(apiProvider).postAuthLogout();
    } catch (_) {
      // Logging out locally matters more than telling the server.
    }
    await ref.read(tokenStoreProvider).clear();
    state = const AsyncData(null);
  }
}

final sessionProvider = AsyncNotifierProvider<SessionNotifier, User?>(SessionNotifier.new);

/// Convenience: the user when signed in.
final userProvider = Provider<User?>((ref) => ref.watch(sessionProvider).value);

// ------------------------------------------------------------------ security & realtime

final deviceSecurityProvider = Provider<DeviceSecurity>((ref) => DeviceSecurity());

final marketSocketProvider = Provider<MarketSocket>((ref) {
  final env = ref.watch(envProvider);
  final store = ref.watch(tokenStoreProvider);
  final socket = MarketSocket(
    url: env.wsUrl,
    connector: env.useMocks ? mockConnector(ref.watch(mockBackendProvider)) : ioConnector,
    token: () async => (await store.read())?.accessToken,
  );
  ref.onDispose(socket.dispose);
  return socket;
});

final wsStatusProvider = StreamProvider<WsStatus>((ref) {
  final s = ref.watch(marketSocketProvider);
  return Stream<WsStatus>.multi((c) {
    c.add(s.status);
    final sub = s.statusStream.listen(c.add);
    c.onCancel = sub.cancel;
  });
});
