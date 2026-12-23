import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../config/site.dart';
import '../../content/static_content.g.dart';
import '../../core/format.dart';
import '../../state/providers.dart';
import '../../theme/app_theme.dart';
import '../../theme/tokens.g.dart';
import '../../ui/common.dart';
import '../../ui/prose.dart';
import '../coming_soon/coming_soon_screen.dart' show legalTitle;

/// Legal pages, shared with the web app (tool/sync_static_content.mts).
/// The English text is authoritative; Hindi translations wait for legal review.
class LegalScreen extends ConsumerWidget {
  const LegalScreen({super.key, required this.slug});
  final String slug;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final env = ref.watch(envProvider);
    if (slug == 'fees') {
      WidgetsBinding.instance.addPostFrameCallback((_) => context.pushReplacement('/fees'));
      return const Scaffold(body: LoadingState());
    }
    final doc = legalDocs[slug];
    if (doc == null) {
      return Scaffold(appBar: AppBar(), body: EmptyState(title: l.errorTitle, body: slug));
    }
    return Scaffold(
      appBar: AppBar(title: Text(legalTitle(context, slug))),
      body: SafeArea(
        child: ListView(padding: const EdgeInsets.all(NsSpace.s4), children: [
          Semantics(header: true, child: Text(doc.title, style: context.text.headlineSmall)),
          const SizedBox(height: NsSpace.s1),
          Text(l.lastUpdated(Fmt.date(doc.updated)), style: context.text.bodySmall?.copyWith(color: context.ns.mutedForeground)),
          if (context.lang == 'hi') ...[const SizedBox(height: NsSpace.s3), Notice(l.legalEnglishOnly)],
          const SizedBox(height: NsSpace.s4),
          Text(doc.intro, style: context.text.bodyLarge?.copyWith(height: 1.5)),
          const SizedBox(height: NsSpace.s4),
          for (final s in doc.sections) ...[
            Semantics(header: true, child: Text(s.heading, style: context.text.titleMedium)),
            const SizedBox(height: NsSpace.s2),
            Prose(s.body),
          ],
          if (slug == 'grievance-redressal') ...[
            KeyValueRow(l.supportEmail, env.supportEmail, copyable: true),
            KeyValueRow(l.grievanceOfficer, env.grievanceEmail, copyable: true),
          ],
          const Divider(height: NsSpace.s8),
          Text(l.legalPages, style: context.text.titleSmall),
          Wrap(spacing: NsSpace.s1, children: [
            for (final s in Site.legalPages.keys.where((s) => s != slug && legalDocs.containsKey(s)))
              TextButton(onPressed: () => context.pushReplacement('/legal/$s'), child: Text(legalTitle(context, s))),
          ]),
          LegalFooter(fiuRegNo: env.fiuRegNo),
        ]),
      ),
    );
  }
}
