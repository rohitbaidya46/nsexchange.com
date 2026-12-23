import 'package:clock/clock.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:material_ui/material_ui.dart';
import 'package:ns_exchange/api/mock/mock_backend.dart';
import 'package:ns_exchange/api/token_store.dart';
import 'package:ns_exchange/app.dart';
import 'package:ns_exchange/config/env.dart';
import 'package:ns_exchange/l10n/gen/app_localizations.dart';
import 'package:ns_exchange/router.dart';
import 'package:ns_exchange/state/providers.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// English strings, so flows find widgets by the same text a user reads.
final L10n en = lookupL10n(const Locale('en'));

/// Drives the whole app against the in-app mock backend. Shared by the widget
/// tests (test/) and the on-device smoke run (integration_test/).
class App {
  App(this.t, this.backend, this.container);
  final WidgetTester t;
  final MockBackend backend;
  final ProviderContainer container;

  static Future<App> launch(WidgetTester t, {bool comingSoon = false, DateTime? launchAt, Duration simDelay = const Duration(seconds: 2)}) async {
    SharedPreferences.setMockInitialValues({});
    final prefs = await SharedPreferences.getInstance();
    await initializeDateFormatting('en_IN');
    await initializeDateFormatting('hi');
    final env = AppEnv.forFlavor(Flavor.dev).copyWith(useMocks: true, comingSoonDefault: comingSoon, launchAt: launchAt);
    final backend = MockBackend(latency: Duration.zero, comingSoon: comingSoon, launchAt: launchAt, clock: () => clock.now(), simDelay: simDelay);
    t.view.physicalSize = const Size(1179, 2556);
    t.view.devicePixelRatio = 3;
    addTearDown(t.view.reset);
    final container = ProviderContainer(overrides: [
      envProvider.overrideWithValue(env),
      prefsProvider.overrideWithValue(prefs),
      tokenStoreProvider.overrideWithValue(MemoryTokenStore()),
      mockBackendProvider.overrideWithValue(backend),
    ]);
    await t.pumpWidget(UncontrolledProviderScope(container: container, child: const NsApp()));
    final app = App(t, backend, container);
    await app.settle();
    return app;
  }

  static bool _fontsLoaded = false;

  /// Call from setUpAll (widget tests only; devices have the font). The real UI font, so text has phone-like widths and overflow checks mean something
  /// (the default test font draws every glyph as a full square).
  static Future<void> loadFonts() async {
    if (_fontsLoaded) return;
    final inter = FontLoader('Inter')..addFont(rootBundle.load('assets/fonts/InterVariable.ttf'));
    await inter.load();
    _fontsLoaded = true;
  }

  /// Await [f] while pumping, because the mock backend's timers only run when fake time moves.
  Future<T> wait<T>(Future<T> f) async {
    T? value;
    Object? error;
    var done = false;
    f.then((v) {
      value = v;
      done = true;
    }, onError: (Object e) {
      error = e;
      done = true;
    });
    for (var i = 0; i < 100 && !done; i++) {
      await t.pump(const Duration(milliseconds: 50));
    }
    if (error != null) throw error!;
    expect(done, isTrue, reason: 'future did not complete');
    return value as T;
  }

  /// Unmount the app so providers dispose their sockets and timers.
  Future<void> close() async {
    await t.pumpWidget(const SizedBox.shrink());
    container.dispose();
    await t.pump(const Duration(seconds: 1));
  }

  /// The app always has live timers (prices, clock), so pumpAndSettle never returns.
  Future<void> settle([Duration d = const Duration(milliseconds: 1500)]) async {
    final steps = d.inMilliseconds ~/ 100;
    for (var i = 0; i < steps; i++) {
      await t.pump(const Duration(milliseconds: 100));
    }
  }

  void go(String location) => container.read(routerProvider).go(location);
  Future<void> open(String location) async {
    go(location);
    await settle();
  }

  Finder field(String label) => find.ancestor(of: find.text(label), matching: find.byType(TextField)).first;

  Future<void> enter(String label, String text) async {
    if (find.text(label).evaluate().isEmpty) await scrollTo(find.text(label));
    final f = field(label);
    await t.ensureVisible(f);
    await t.enterText(f, text);
    await t.pump();
  }

  /// Tap the visible widget showing [text] (the last match: sheets and dialogs sit on top).
  Future<void> tap(String text, {bool settleAfter = true}) async {
    if (const bool.fromEnvironment('FLOW_TRACE')) debugPrint('[flow] tap $text');
    var f = find.text(text);
    if (f.evaluate().isEmpty) await scrollTo(f);
    expect(f, findsWidgets, reason: 'no "$text" on screen; showing: ${texts().join(' | ')}');
    if (f.hitTestable().evaluate().isNotEmpty) {
      f = f.hitTestable().last;
    } else {
      f = f.last;
      await t.ensureVisible(f);
      await t.pump(const Duration(milliseconds: 300));
      if (f.hitTestable().evaluate().isEmpty) await dismissToasts();
    }
    await t.tap(f);
    if (settleAfter) await settle();
  }

  /// Lists build lazily: scroll the main list down until [f] exists.
  Future<void> scrollTo(Finder f) async {
    final lists = find.byType(Scrollable).hitTestable();
    for (final e in lists.evaluate().toList().reversed) {
      final state = (e as StatefulElement).state as ScrollableState;
      if (state.widget.axisDirection != AxisDirection.down) continue;
      state.position.jumpTo(0);
      await t.pump();
      for (var i = 0; i < 20 && f.evaluate().isEmpty; i++) {
        final pos = state.position;
        if (pos.pixels >= pos.maxScrollExtent) break;
        pos.jumpTo((pos.pixels + 300).clamp(0, pos.maxScrollExtent));
        await t.pump();
      }
      if (f.evaluate().isNotEmpty) return;
    }
  }

  /// A snackbar can sit over a bottom button, just as it would for a user; clear it.
  Future<void> dismissToasts() async {
    for (final e in find.byType(ScaffoldMessenger).evaluate()) {
      (e as StatefulElement).state is ScaffoldMessengerState ? (e.state as ScaffoldMessengerState).removeCurrentSnackBar() : null;
    }
    await t.pump(const Duration(milliseconds: 300));
  }

  Future<void> tapKey(String key) async {
    final f = find.byKey(ValueKey(key));
    await t.ensureVisible(f);
    await t.tap(f);
    await settle();
  }

  Future<void> check(String label) async {
    final f = find.ancestor(of: find.text(label), matching: find.byType(CheckboxListTile)).first;
    await t.ensureVisible(f);
    await t.tap(find.descendant(of: f, matching: find.byType(Checkbox)));
    await t.pump();
  }

  /// Every visible string, for debugging a flow.
  List<String> texts() => [
        for (final e in find.byType(Text).evaluate())
          if ((e.widget as Text).data case final d?) d else ((e.widget as Text).textSpan?.toPlainText() ?? ''),
      ];

  Future<void> seesSoon(String text) async {
    if (find.textContaining(text).evaluate().isEmpty) await scrollTo(find.textContaining(text));
    sees(text);
  }

  void sees(String text) => expect(find.textContaining(text), findsWidgets, reason: 'expected "$text" on screen; showing: ${texts().join(" | ")}');
  void doesNotSee(String text) => expect(find.textContaining(text), findsNothing);
  bool showing(String text) => find.textContaining(text).evaluate().isNotEmpty;

  /// The top-most location, pushed routes included.
  String get location => container.read(routerProvider).state.uri.toString();

  Future<void> login({String email = MockBackend.demoEmail, String password = MockBackend.demoPassword}) async {
    await open('/login');
    await enter(en.emailOrMobile, email);
    await enter(en.password, password);
    await tap(en.login);
    // The mock treats every login as a new device: e-mail OTP, then the authenticator code.
    await codeStep(MockBackend.demoOtp);
    await codeStep(MockBackend.demoTotp);
    expect(location, '/home');
  }

  /// Answer the re-authentication sheet (TOTP; it submits at six digits).
  Future<void> reauth({String? password}) async {
    expect(find.text(en.reauthTitle), findsOneWidget, reason: 'expected the re-auth sheet');
    if (password != null) await enter(en.password, password);
    await t.enterText(field(en.totpTitle), MockBackend.demoTotp);
    await settle();
  }

  /// Fill the 6-digit code on the challenge screen and continue.
  Future<void> codeStep(String code) async {
    final f = find.byType(TextField).hitTestable().first;
    await t.enterText(f, code);
    // Six digits submit by themselves.
    await settle();
  }
}
