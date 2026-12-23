import 'package:material_ui/material_ui.dart';

import '../theme/app_theme.dart';
import '../theme/tokens.g.dart';

/// Renders plain-text content: blank lines split paragraphs, "## " lines are headings,
/// "- " lines are bullets. Content comes from our own CMS, so no HTML or links are parsed.
class Prose extends StatelessWidget {
  const Prose(this.text, {super.key});
  final String text;

  @override
  Widget build(BuildContext context) {
    final blocks = text.trim().split(RegExp(r'\n\s*\n'));
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      for (final b in blocks) ...[
        if (b.startsWith('## '))
          Semantics(header: true, child: Text(b.substring(3).trim(), style: context.text.titleMedium))
        else if (b.trimLeft().startsWith('- '))
          for (final line in b.split('\n').where((x) => x.trim().isNotEmpty))
            Padding(
              padding: const EdgeInsets.only(bottom: 4),
              child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                const Text('•  '),
                Expanded(child: Text(line.trim().replaceFirst(RegExp(r'^- '), ''), style: context.text.bodyMedium?.copyWith(height: 1.5))),
              ]),
            )
        else
          Text(b.trim(), style: context.text.bodyMedium?.copyWith(height: 1.5)),
        const SizedBox(height: NsSpace.s3),
      ],
    ]);
  }
}
