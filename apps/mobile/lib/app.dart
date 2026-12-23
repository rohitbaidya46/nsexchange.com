import 'package:clock/clock.dart' as clk;
import 'dart:async';
import 'dart:io';

import 'package:cupertino_ui/cupertino_ui.dart' show GlobalCupertinoLocalizations;
import 'package:flutter_localizations/flutter_localizations.dart' show GlobalWidgetsLocalizations;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import 'config/site.dart';
import 'core/push/push_service.dart';
import 'l10n/gen/app_localizations.dart';
import 'router.dart';
import 'state/providers.dart';
import 'theme/app_theme.dart';
import 'theme/tokens.g.dart';
import 'ui/common.dart';

final pushServiceProvider = Provider<PushService>((ref) => PushService(ref.watch(apiProvider), enabled: ref.watch(envProvider).pushEnabled));

class NsApp extends ConsumerWidget {
  const NsApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final router = ref.watch(routerProvider);
    return MaterialApp.router(
      title: Site.brand,
      debugShowCheckedModeBanner: false,
      routerConfig: router,
      theme: AppTheme.light(),
      darkTheme: AppTheme.dark(),
      themeMode: ref.watch(themeModeProvider),
      locale: ref.watch(localeProvider),
      supportedLocales: L10n.supportedLocales,
      localizationsDelegates: const [L10n.delegate, GlobalMaterialLocalizations.delegate, GlobalWidgetsLocalizations.delegate, GlobalCupertinoLocalizations.delegate],
      builder: (context, child) => SessionGuard(child: child ?? const SizedBox.shrink()),
    );
  }
}

int compareVersions(String a, String b) {
  List<int> p(String v) => v.split('.').map((x) => int.tryParse(x) ?? 0).toList()..addAll([0, 0, 0]);
  final x = p(a), y = p(b);
  for (var i = 0; i < 3; i++) {
    if (x[i] != y[i]) return x[i].compareTo(y[i]);
  }
  return 0;
}

/// App-wide security behaviour:
/// - logs out after 15 minutes without interaction, or when the app comes back after that long;
/// - asks for biometrics on resume when the user turned it on;
/// - warns once on rooted / jailbroken devices;
/// - blocks old versions below /config minAppVersion;
/// - registers for push after login.
class SessionGuard extends ConsumerStatefulWidget {
  const SessionGuard({super.key, required this.child});
  final Widget child;

  @override
  ConsumerState<SessionGuard> createState() => _SessionGuardState();
}

class _SessionGuardState extends ConsumerState<SessionGuard> with WidgetsBindingObserver {
  DateTime _lastActivity = clk.clock.now();
  DateTime? _pausedAt;
  Timer? _idleTimer;
  bool _locked = false;
  bool _unlocking = false;
  bool _rootChecked = false;
  StreamSubscription<void>? _expiredSub;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _idleTimer = Timer.periodic(const Duration(seconds: 20), (_) => _checkIdle());
    _expiredSub = ref.read(sessionExpiredProvider).stream.listen((_) {
      if (mounted) _notify(context.l10n.sessionExpired);
    });
    WidgetsBinding.instance.addPostFrameCallback((_) => _rootCheck());
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _idleTimer?.cancel();
    _expiredSub?.cancel();
    super.dispose();
  }

  void _notify(String msg) {
    final ctx = rootNavigatorKey.currentContext;
    if (ctx != null) ScaffoldMessenger.maybeOf(ctx)?.showSnackBar(SnackBar(content: Text(msg)));
  }

  Duration get _timeout => ref.read(envProvider).idleTimeout;

  Future<void> _checkIdle() async {
    if (ref.read(userProvider) == null) return;
    if (clk.clock.now().difference(_lastActivity) >= _timeout) await _timeOut();
  }

  Future<void> _timeOut() async {
    final msg = context.l10n.idleLocked;
    await ref.read(sessionProvider.notifier).logout();
    _notify(msg);
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    switch (state) {
      case AppLifecycleState.paused || AppLifecycleState.hidden:
        _pausedAt ??= clk.clock.now();
      case AppLifecycleState.resumed:
        final pausedAt = _pausedAt;
        _pausedAt = null;
        ref.read(marketSocketProvider).retryNow();
        if (ref.read(userProvider) == null || pausedAt == null) return;
        if (clk.clock.now().difference(pausedAt) >= _timeout || clk.clock.now().difference(_lastActivity) >= _timeout) {
          _timeOut();
        } else if (ref.read(biometricEnabledProvider) && clk.clock.now().difference(pausedAt) > const Duration(seconds: 30)) {
          setState(() => _locked = true);
          _unlock();
        }
      default:
        break;
    }
  }

  Future<void> _unlock() async {
    if (_unlocking) return;
    _unlocking = true;
    final ok = await ref.read(deviceSecurityProvider).authenticate(context.l10n.unlockReason);
    _unlocking = false;
    if (ok && mounted) {
      _lastActivity = clk.clock.now();
      setState(() => _locked = false);
    }
  }

  Future<void> _rootCheck() async {
    if (_rootChecked) return;
    _rootChecked = true;
    final compromised = await ref.read(deviceSecurityProvider).isCompromised();
    final ctx = rootNavigatorKey.currentContext;
    if (!compromised || ctx == null || !ctx.mounted) return;
    final l = ctx.l10n;
    await showDialog<void>(
      context: ctx,
      barrierDismissible: false,
      builder: (c) => AlertDialog(
        icon: Icon(Icons.gpp_bad_outlined, color: c.colors.error),
        title: Text(l.rootWarningTitle),
        content: Text(l.rootWarningBody),
        actions: [FilledButton(onPressed: () => Navigator.pop(c), child: Text(l.rootWarningContinue))],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    ref.listen(userProvider, (prev, next) {
      if (prev?.id == next?.id) return;
      _lastActivity = clk.clock.now();
      ref.read(marketSocketProvider).reconnect(); // private channels use the new token
      final push = ref.read(pushServiceProvider);
      if (next != null && next.twoFactorEnabled) {
        push.register(
          onForeground: (m) {
            final n = m.notification;
            if (n?.title != null) _notify(n!.title!);
          },
          onOpen: (link) => ref.read(routerProvider).push(link),
        );
      } else if (next == null) {
        push.unregister();
      }
    });

    final remote = ref.watch(remoteProvider).value;
    final minVersion = remote == null ? null : (Platform.isIOS ? remote.config.minAppVersion.ios : remote.config.minAppVersion.android);
    final outdated = minVersion != null && compareVersions(Site.appVersion, minVersion) < 0;

    return Listener(
      behavior: HitTestBehavior.translucent,
      onPointerDown: (_) => _lastActivity = clk.clock.now(),
      child: Stack(children: [
        widget.child,
        if (outdated) const _Blocker(kind: _BlockKind.update),
        if (_locked) _Blocker(kind: _BlockKind.lock, onUnlock: _unlock, onLogout: () async {
          setState(() => _locked = false);
          await ref.read(sessionProvider.notifier).logout();
        }),
      ]),
    );
  }
}

enum _BlockKind { lock, update }

class _Blocker extends StatelessWidget {
  const _Blocker({required this.kind, this.onUnlock, this.onLogout});
  final _BlockKind kind;
  final VoidCallback? onUnlock;
  final VoidCallback? onLogout;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final lock = kind == _BlockKind.lock;
    return Positioned.fill(
      child: Material(
        color: Theme.of(context).colorScheme.surface,
        child: SafeArea(
          child: Padding(
            padding: const EdgeInsets.all(NsSpace.s6),
            child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
              const BrandMark(size: 64),
              const SizedBox(height: NsSpace.s6),
              Text(lock ? l.unlockTitle : l.updateRequiredTitle, style: context.text.headlineSmall, textAlign: TextAlign.center),
              const SizedBox(height: NsSpace.s2),
              Text(lock ? l.unlockSub : l.updateRequiredBody, textAlign: TextAlign.center),
              const SizedBox(height: NsSpace.s6),
              if (lock) ...[
                FilledButton.icon(onPressed: onUnlock, icon: const Icon(Icons.fingerprint_rounded), label: Text(l.unlock)),
                TextButton(onPressed: onLogout, child: Text(l.usePasswordInstead)),
              ],
            ]),
          ),
        ),
      ),
    );
  }
}
