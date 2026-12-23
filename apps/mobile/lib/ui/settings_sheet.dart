import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../state/providers.dart';
import '../theme/tokens.g.dart';
import 'common.dart';

/// Language and theme. Available everywhere, including before login.
class SettingsButton extends StatelessWidget {
  const SettingsButton({super.key});

  @override
  Widget build(BuildContext context) => IconButton(
        tooltip: '${context.l10n.language} · ${context.l10n.theme}',
        icon: const Icon(Icons.translate_rounded),
        onPressed: () => showModalBottomSheet<void>(context: context, showDragHandle: true, builder: (_) => const SettingsSheet()),
      );
}

class SettingsSheet extends ConsumerWidget {
  const SettingsSheet({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final locale = ref.watch(localeProvider);
    final mode = ref.watch(themeModeProvider);
    return SafeArea(
      child: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(NsSpace.s4, 0, NsSpace.s4, NsSpace.s4),
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(l.language, style: Theme.of(context).textTheme.titleMedium),
          const SizedBox(height: NsSpace.s2),
          SegmentedButton<String>(
            segments: const [
              ButtonSegment(value: 'en', label: Text('English')),
              ButtonSegment(value: 'hi', label: Text('हिन्दी')),
            ],
            selected: {locale.languageCode},
            onSelectionChanged: (s) => ref.read(localeProvider.notifier).set(Locale(s.first)),
          ),
          const SizedBox(height: NsSpace.s4),
          Text(l.theme, style: Theme.of(context).textTheme.titleMedium),
          const SizedBox(height: NsSpace.s2),
          SegmentedButton<ThemeMode>(
            segments: [
              ButtonSegment(value: ThemeMode.dark, label: Text(l.themeDark)),
              ButtonSegment(value: ThemeMode.light, label: Text(l.themeLight)),
              ButtonSegment(value: ThemeMode.system, label: Text(l.themeSystem)),
            ],
            selected: {mode},
            onSelectionChanged: (s) => ref.read(themeModeProvider.notifier).set(s.first),
          ),
        ]),
      ),
    );
  }
}
