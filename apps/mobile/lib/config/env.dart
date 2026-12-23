import 'package:flutter/foundation.dart';

/// Build flavour. Each has its own entry point (`lib/main_<flavour>.dart`),
/// Android product flavour and iOS scheme.
enum Flavor { dev, staging, prod }

/// Build-time configuration. Values come from the flavour, and any of them can be
/// overridden with `--dart-define=NAME=value`. Nothing here is secret: it all ships in the app.
@immutable
class AppEnv {
  const AppEnv({
    required this.flavor,
    required this.apiBaseUrl,
    required this.wsUrl,
    required this.useMocks,
    required this.comingSoonDefault,
    required this.launchAt,
    required this.certificatePins,
    required this.supportEmail,
    required this.grievanceEmail,
    required this.siteUrl,
    required this.fiuRegNo,
    required this.idleTimeout,
    required this.pushEnabled,
    this.googleServerClientId = '',
  });

  final Flavor flavor;

  /// REST base URL including the /api prefix, e.g. https://api.ns.exchange/api.
  final String apiBaseUrl;
  final String wsUrl;

  /// Serve every request from the in-app mock backend (lib/api/mock). No network needed.
  final bool useMocks;

  /// Used until remote config (/api/config) answers. Fails safe: true.
  final bool comingSoonDefault;

  /// Launch moment with an explicit offset (IST), e.g. 2027-02-19T10:00:00+05:30.
  final DateTime launchAt;

  /// Base64 SHA-256 hashes of the server certificate's public key (SPKI) for pinning.
  /// Empty = no pinning (dev and mock builds only).
  final List<String> certificatePins;

  final String supportEmail;
  final String grievanceEmail;
  final String siteUrl;

  /// FIU-IND registration number. Empty until issued; the footer line stays hidden until then.
  final String fiuRegNo;

  /// Inactivity timeout on sensitive screens.
  final Duration idleTimeout;

  /// Firebase Cloud Messaging. Off until google-services.json / GoogleService-Info.plist are added.
  final bool pushEnabled;

  /// OAuth web client ID that Google issues ID tokens for (the backend verifies them).
  /// Empty hides the Google button outside mock mode.
  final String googleServerClientId;

  bool get isProd => flavor == Flavor.prod;

  static const defaultLaunchAt = '2027-02-19T10:00:00+05:30';

  factory AppEnv.forFlavor(Flavor flavor) {
    const apiOverride = String.fromEnvironment('API_URL');
    const wsOverride = String.fromEnvironment('WS_URL');
    const mocks = String.fromEnvironment('USE_MOCKS');
    const comingSoon = String.fromEnvironment('COMING_SOON');
    const launch = String.fromEnvironment('LAUNCH_AT', defaultValue: defaultLaunchAt);
    const pins = String.fromEnvironment('CERT_PINS');
    const fiu = String.fromEnvironment('FIU_REG_NO');
    const idle = int.fromEnvironment('IDLE_TIMEOUT_MIN', defaultValue: 15);
    const push = String.fromEnvironment('PUSH_ENABLED');
    const googleClient = String.fromEnvironment('GOOGLE_SERVER_CLIENT_ID');

    final (api, ws) = switch (flavor) {
      Flavor.dev => ('https://api.dev.ns.exchange/api', 'wss://stream.dev.ns.exchange/ws'),
      Flavor.staging => ('https://api.staging.ns.exchange/api', 'wss://stream.staging.ns.exchange/ws'),
      Flavor.prod => ('https://api.ns.exchange/api', 'wss://stream.ns.exchange/ws'),
    };

    return AppEnv(
      flavor: flavor,
      apiBaseUrl: (apiOverride.isEmpty ? api : apiOverride).replaceAll(RegExp(r'/+$'), ''),
      wsUrl: wsOverride.isEmpty ? ws : wsOverride,
      // Dev runs on mocks unless told otherwise; staging and prod never default to mocks.
      useMocks: parseBool(mocks, fallback: flavor == Flavor.dev),
      comingSoonDefault: parseBool(comingSoon, fallback: true),
      launchAt: parseLaunchAt(launch),
      certificatePins: pins.split(',').map((p) => p.trim()).where((p) => p.isNotEmpty).toList(),
      supportEmail: 'support@ns.exchange',
      grievanceEmail: 'grievance@ns.exchange',
      siteUrl: 'https://nsexchange.com',
      fiuRegNo: RegExp(r'^\s*(\[RE-ID\])?\s*$').hasMatch(fiu) ? '' : fiu.trim(),
      idleTimeout: Duration(minutes: idle < 1 ? 15 : idle),
      pushEnabled: parseBool(push, fallback: false),
      googleServerClientId: googleClient,
    );
  }

  /// Test helper.
  AppEnv copyWith({bool? useMocks, bool? comingSoonDefault, DateTime? launchAt, Duration? idleTimeout}) => AppEnv(
        flavor: flavor,
        apiBaseUrl: apiBaseUrl,
        wsUrl: wsUrl,
        useMocks: useMocks ?? this.useMocks,
        comingSoonDefault: comingSoonDefault ?? this.comingSoonDefault,
        launchAt: launchAt ?? this.launchAt,
        certificatePins: certificatePins,
        supportEmail: supportEmail,
        grievanceEmail: grievanceEmail,
        siteUrl: siteUrl,
        fiuRegNo: fiuRegNo,
        idleTimeout: idleTimeout ?? this.idleTimeout,
        pushEnabled: pushEnabled,
        googleServerClientId: googleServerClientId,
      );
}

bool parseBool(String value, {required bool fallback}) {
  if (value.trim().isEmpty) return fallback;
  return const ['true', '1', 'yes', 'on'].contains(value.trim().toLowerCase());
}

final _isoWithOffset = RegExp(r'^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$');

/// Parses an ISO timestamp that must carry an explicit offset. Falls back to the default launch time.
DateTime parseLaunchAt(String value) {
  final raw = value.trim();
  if (_isoWithOffset.hasMatch(raw)) {
    final d = DateTime.tryParse(raw);
    if (d != null) return d.toUtc();
  }
  if (raw.isNotEmpty) debugPrint('[env] LAUNCH_AT "$raw" is invalid or has no UTC offset; using ${AppEnv.defaultLaunchAt}');
  return DateTime.parse(AppEnv.defaultLaunchAt).toUtc();
}
