import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import 'tokens.g.dart';

/// Semantic colours that Material's ColorScheme has no slot for (price up/down, warning).
@immutable
class NsColors extends ThemeExtension<NsColors> {
  const NsColors({
    required this.up,
    required this.down,
    required this.warning,
    required this.onWarning,
    required this.muted,
    required this.mutedForeground,
    required this.card,
    required this.border,
    required this.gold,
  });

  final Color up;
  final Color down;
  final Color warning;
  final Color onWarning;
  final Color muted;
  final Color mutedForeground;
  final Color card;
  final Color border;
  final Color gold;

  static const dark = NsColors(
    up: NsDark.up,
    down: NsDark.down,
    warning: NsDark.warning,
    onWarning: NsDark.warningForeground,
    muted: NsDark.muted,
    mutedForeground: NsDark.mutedForeground,
    card: NsDark.card,
    border: NsDark.border,
    gold: NsBrand.gold,
  );

  static const light = NsColors(
    up: NsLight.up,
    down: NsLight.down,
    warning: NsLight.warning,
    onWarning: NsLight.warningForeground,
    muted: NsLight.muted,
    mutedForeground: NsLight.mutedForeground,
    card: NsLight.card,
    border: NsLight.border,
    gold: NsBrand.gold,
  );

  /// Green for gains, red for losses.
  Color change(num pct) => pct >= 0 ? up : down;

  @override
  NsColors copyWith() => this;

  @override
  NsColors lerp(NsColors? other, double t) => t < 0.5 || other == null ? this : other;
}

extension NsThemeX on BuildContext {
  NsColors get ns => Theme.of(this).extension<NsColors>()!;
  ColorScheme get colors => Theme.of(this).colorScheme;
  TextTheme get text => Theme.of(this).textTheme;
}

abstract final class AppTheme {
  static ThemeData dark() => _build(Brightness.dark);
  static ThemeData light() => _build(Brightness.light);

  static ThemeData _build(Brightness b) {
    final d = b == Brightness.dark;
    final scheme = ColorScheme(
      brightness: b,
      primary: d ? NsDark.primary : NsLight.primary,
      onPrimary: d ? NsDark.primaryForeground : NsLight.primaryForeground,
      secondary: NsBrand.gold,
      onSecondary: d ? NsDark.accentForeground : NsLight.accentForeground,
      error: d ? NsDark.destructive : NsLight.destructive,
      onError: d ? NsDark.destructiveForeground : NsLight.destructiveForeground,
      surface: d ? NsDark.background : NsLight.background,
      onSurface: d ? NsDark.foreground : NsLight.foreground,
      surfaceContainerLowest: d ? NsDark.background : NsLight.background,
      surfaceContainerLow: d ? NsDark.card : NsLight.card,
      surfaceContainer: d ? NsDark.card : NsLight.card,
      surfaceContainerHigh: d ? NsDark.muted : NsLight.muted,
      surfaceContainerHighest: d ? NsDark.muted : NsLight.muted,
      onSurfaceVariant: d ? NsDark.mutedForeground : NsLight.mutedForeground,
      outline: d ? NsDark.input : NsLight.input,
      outlineVariant: d ? NsDark.border : NsLight.border,
    );
    final ns = d ? NsColors.dark : NsColors.light;
    final base = ThemeData(brightness: b, colorScheme: scheme, useMaterial3: true, fontFamily: NsType.fontFamily);
    final radius = BorderRadius.circular(NsRadius.md);

    return base.copyWith(
      scaffoldBackgroundColor: scheme.surface,
      extensions: [ns],
      textTheme: base.textTheme.apply(bodyColor: scheme.onSurface, displayColor: scheme.onSurface).copyWith(
            headlineMedium: base.textTheme.headlineMedium?.copyWith(fontSize: NsType.x2xl, fontWeight: FontWeight.w700),
            titleLarge: base.textTheme.titleLarge?.copyWith(fontSize: NsType.xl, fontWeight: FontWeight.w600),
            titleMedium: base.textTheme.titleMedium?.copyWith(fontSize: NsType.base, fontWeight: FontWeight.w600),
            bodyMedium: base.textTheme.bodyMedium?.copyWith(fontSize: NsType.sm),
            bodySmall: base.textTheme.bodySmall?.copyWith(fontSize: NsType.xs, color: ns.mutedForeground),
          ),
      appBarTheme: AppBarTheme(
        backgroundColor: scheme.surface,
        foregroundColor: scheme.onSurface,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        centerTitle: false,
        systemOverlayStyle: d ? SystemUiOverlayStyle.light : SystemUiOverlayStyle.dark,
        titleTextStyle: TextStyle(fontFamily: NsType.fontFamily, fontSize: NsType.lg, fontWeight: FontWeight.w600, color: scheme.onSurface),
      ),
      cardTheme: CardThemeData(
        color: ns.card,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(NsRadius.lg), side: BorderSide(color: ns.border)),
      ),
      dividerTheme: DividerThemeData(color: ns.border, space: 1, thickness: 1),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: ns.card,
        isDense: true,
        contentPadding: const EdgeInsets.symmetric(horizontal: NsSpace.s3, vertical: NsSpace.s3),
        border: OutlineInputBorder(borderRadius: radius, borderSide: BorderSide(color: scheme.outline)),
        enabledBorder: OutlineInputBorder(borderRadius: radius, borderSide: BorderSide(color: scheme.outline)),
        focusedBorder: OutlineInputBorder(borderRadius: radius, borderSide: BorderSide(color: scheme.primary, width: 2)),
        errorBorder: OutlineInputBorder(borderRadius: radius, borderSide: BorderSide(color: scheme.error)),
        helperMaxLines: 3,
        errorMaxLines: 3,
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          minimumSize: const Size(64, 48),
          shape: RoundedRectangleBorder(borderRadius: radius),
          textStyle: const TextStyle(fontFamily: NsType.fontFamily, fontWeight: FontWeight.w600, fontSize: NsType.base),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          minimumSize: const Size(64, 48),
          shape: RoundedRectangleBorder(borderRadius: radius),
          side: BorderSide(color: scheme.outline),
          foregroundColor: scheme.onSurface,
        ),
      ),
      textButtonTheme: TextButtonThemeData(style: TextButton.styleFrom(minimumSize: const Size(48, 44))),
      chipTheme: base.chipTheme.copyWith(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(NsRadius.full)),
        side: BorderSide(color: ns.border),
        backgroundColor: ns.card,
        selectedColor: scheme.primary.withValues(alpha: 0.18),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: ns.card,
        indicatorColor: scheme.primary.withValues(alpha: 0.18),
        surfaceTintColor: Colors.transparent,
        labelTextStyle: WidgetStatePropertyAll(TextStyle(fontFamily: NsType.fontFamily, fontSize: NsType.xs, color: scheme.onSurface)),
      ),
      tabBarTheme: TabBarThemeData(
        labelColor: scheme.onSurface,
        unselectedLabelColor: ns.mutedForeground,
        indicatorColor: scheme.primary,
        dividerColor: ns.border,
      ),
      snackBarTheme: SnackBarThemeData(behavior: SnackBarBehavior.floating, shape: RoundedRectangleBorder(borderRadius: radius)),
      bottomSheetTheme: BottomSheetThemeData(backgroundColor: scheme.surface, surfaceTintColor: Colors.transparent, showDragHandle: true),
      dialogTheme: DialogThemeData(backgroundColor: scheme.surface, surfaceTintColor: Colors.transparent),
      listTileTheme: ListTileThemeData(iconColor: ns.mutedForeground, contentPadding: const EdgeInsets.symmetric(horizontal: NsSpace.s4)),
    );
  }
}
