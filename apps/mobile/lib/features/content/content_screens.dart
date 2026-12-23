import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../api/api_error.dart';
import '../../api/generated/models.g.dart';
import '../../content/static_content.g.dart';
import '../../core/format.dart';
import '../../core/validators.dart';
import '../../state/market.dart';
import '../../state/providers.dart';
import '../../theme/app_theme.dart';
import '../../theme/tokens.g.dart';
import '../../ui/common.dart';
import '../../ui/prose.dart';
import '../home/home_screen.dart' show announcementsProvider;

final articlesProvider = FutureProvider<List<HelpArticle>>((ref) => ref.watch(apiProvider).getSupportArticles());
final newsProvider = FutureProvider<List<NewsItem>>((ref) => ref.watch(apiProvider).getContentNews());
final announcementProvider = FutureProvider.autoDispose.family<Announcement, String>((ref, s) => ref.watch(apiProvider).getContentAnnouncementsBySlug(s));
final newsItemProvider = FutureProvider.autoDispose.family<NewsItem, String>((ref, s) => ref.watch(apiProvider).getContentNewsBySlug(s));

// ------------------------------------------------------------------ help

class HelpScreen extends ConsumerStatefulWidget {
  const HelpScreen({super.key});
  @override
  ConsumerState<HelpScreen> createState() => _HelpScreenState();
}

class _HelpScreenState extends ConsumerState<HelpScreen> {
  String _q = '';

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Scaffold(
      appBar: AppBar(title: Text(l.helpTitle)),
      body: ListView(padding: const EdgeInsets.all(NsSpace.s4), children: [
        TextField(
          onChanged: (v) => setState(() => _q = v.trim().toLowerCase()),
          textInputAction: TextInputAction.search,
          decoration: InputDecoration(hintText: l.searchHelp, prefixIcon: const Icon(Icons.search_rounded)),
        ),
        const SizedBox(height: NsSpace.s3),
        Wrap(spacing: NsSpace.s2, children: [
          ActionChip(avatar: const Icon(Icons.quiz_outlined, size: 18), label: Text(l.faq), onPressed: () => context.push('/faq')),
          ActionChip(avatar: const Icon(Icons.percent_rounded, size: 18), label: Text(l.fees), onPressed: () => context.push('/fees')),
          ActionChip(avatar: const Icon(Icons.campaign_outlined, size: 18), label: Text(l.announcements), onPressed: () => context.push('/announcements')),
          ActionChip(avatar: const Icon(Icons.gavel_rounded, size: 18), label: Text(l.legalPages), onPressed: () => context.push('/legal/terms')),
        ]),
        const SizedBox(height: NsSpace.s3),
        AsyncView(
          value: ref.watch(articlesProvider),
          onRetry: () => ref.invalidate(articlesProvider),
          data: (all) {
            final list = _q.isEmpty ? all : all.where((a) => '${a.title} ${a.summary} ${a.body}'.toLowerCase().contains(_q)).toList();
            if (list.isEmpty) return EmptyState(title: l.noArticles, icon: Icons.search_off_rounded);
            return Column(children: [
              for (final a in list)
                Card(
                  child: ExpansionTile(
                    title: Text(a.title, style: context.text.titleSmall),
                    subtitle: Text(a.summary, maxLines: 2, overflow: TextOverflow.ellipsis),
                    childrenPadding: const EdgeInsets.fromLTRB(NsSpace.s4, 0, NsSpace.s4, NsSpace.s3),
                    children: [Prose(a.body)],
                  ),
                ),
            ]);
          },
        ),
        const SizedBox(height: NsSpace.s4),
        SectionCard(
          title: l.stillNeedHelp,
          child: Row(children: [
            Expanded(child: FilledButton(onPressed: () => context.push('/contact'), child: Text(l.raiseTicket))),
          ]),
        ),
      ]),
    );
  }
}

// ------------------------------------------------------------------ contact

class ContactScreen extends ConsumerStatefulWidget {
  const ContactScreen({super.key});
  @override
  ConsumerState<ContactScreen> createState() => _ContactScreenState();
}

class _ContactScreenState extends ConsumerState<ContactScreen> {
  String _category = 'account';
  final _subject = TextEditingController();
  final _message = TextEditingController();
  late final _email = TextEditingController(text: ref.read(userProvider)?.email ?? '');
  Map<String, String> _errors = {};
  bool _busy = false;

  @override
  void dispose() {
    _subject.dispose();
    _message.dispose();
    _email.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final l = context.l10n;
    setState(() => _errors = {
          if (!Validators.email(_email.text)) 'email': l.errEmail,
          if (_subject.text.trim().length < 3) 'subject': l.errRequired,
          if (_message.text.trim().length < 10) 'message': l.errMessage,
        });
    if (_errors.isNotEmpty) return;
    setState(() => _busy = true);
    try {
      final r = await ref.read(apiProvider).postSupportTickets(
            body: TicketRequest(category: _category, subject: _subject.text.trim(), message: _message.text.trim(), email: _email.text.trim().toLowerCase()),
          );
      if (!mounted) return;
      await showDialog<void>(
        context: context,
        builder: (c) => AlertDialog(
          icon: Icon(Icons.mark_email_read_outlined, color: c.ns.up, size: 40),
          content: Text(l.ticketCreated(r.ticketId)),
          actions: [TextButton(onPressed: () => Navigator.pop(c), child: Text(l.done))],
        ),
      );
      if (mounted) popOr(context, '/help');
    } on DioException catch (e) {
      final err = ApiException.from(e);
      setState(() => _errors = err.fieldErrors.isEmpty ? {'message': err.message} : err.fieldErrors);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final env = ref.watch(envProvider);
    final cats = {'account': l.catAccount, 'kyc': l.catKyc, 'deposit': l.catDeposit, 'trading': l.catTrading, 'p2p': l.catP2p, 'other': l.catOther};
    return Scaffold(
      appBar: AppBar(title: Text(l.contactTitle)),
      body: ListView(padding: const EdgeInsets.all(NsSpace.s4), children: [
        SectionCard(
          title: l.raiseTicket,
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            DropdownButtonFormField<String>(
              initialValue: _category,
              decoration: InputDecoration(labelText: l.category),
              items: [for (final e in cats.entries) DropdownMenuItem(value: e.key, child: Text(e.value))],
              onChanged: (v) => setState(() => _category = v ?? _category),
            ),
            const SizedBox(height: NsSpace.s3),
            TextField(controller: _email, keyboardType: TextInputType.emailAddress, decoration: InputDecoration(labelText: l.fieldEmail, errorText: _errors['email'])),
            const SizedBox(height: NsSpace.s3),
            TextField(controller: _subject, decoration: InputDecoration(labelText: l.subject, errorText: _errors['subject'])),
            const SizedBox(height: NsSpace.s3),
            TextField(controller: _message, maxLines: 5, maxLength: 2000, decoration: InputDecoration(labelText: l.message, errorText: _errors['message'])),
            const SizedBox(height: NsSpace.s3),
            BusyButton(label: l.submit, busy: _busy, onPressed: _submit),
          ]),
        ),
        const SizedBox(height: NsSpace.s4),
        SectionCard(
          child: Column(children: [
            ListTile(
              contentPadding: EdgeInsets.zero,
              leading: const Icon(Icons.mail_outline_rounded),
              title: Text(l.supportEmail),
              subtitle: Text(env.supportEmail),
              onTap: () => launchUrl(Uri(scheme: 'mailto', path: env.supportEmail)),
            ),
            ListTile(
              contentPadding: EdgeInsets.zero,
              leading: const Icon(Icons.gavel_rounded),
              title: Text(l.grievanceOfficer),
              subtitle: Text('${env.grievanceEmail}\n${l.grievanceDetails}'),
              isThreeLine: true,
              onTap: () => context.push('/legal/grievance-redressal'),
            ),
          ]),
        ),
        const SizedBox(height: NsSpace.s4),
        const _InstitutionalCard(),
      ]),
    );
  }
}

class _InstitutionalCard extends ConsumerStatefulWidget {
  const _InstitutionalCard();
  @override
  ConsumerState<_InstitutionalCard> createState() => _InstitutionalCardState();
}

class _InstitutionalCardState extends ConsumerState<_InstitutionalCard> {
  final _company = TextEditingController();
  final _name = TextEditingController();
  final _email = TextEditingController();
  final _volume = TextEditingController();
  final _message = TextEditingController();
  InstitutionalEnquiryType _type = InstitutionalEnquiryType.institution;
  bool _busy = false;
  Map<String, String> _errors = {};

  @override
  void dispose() {
    for (final c in [_company, _name, _email, _volume, _message]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _submit() async {
    final l = context.l10n;
    setState(() => _errors = {
          if (_company.text.trim().length < 2) 'company': l.errRequired,
          if (!Validators.name(_name.text)) 'contactName': l.errName,
          if (!Validators.email(_email.text)) 'email': l.errEmail,
          if (_message.text.trim().length < 10) 'message': l.errMessage,
        });
    if (_errors.isNotEmpty) return;
    setState(() => _busy = true);
    final ok = await guard(context, () async {
      await ref.read(apiProvider).postInstitutionalEnquiries(
            body: InstitutionalEnquiry(company: _company.text.trim(), contactName: _name.text.trim(), email: _email.text.trim(), type: _type, monthlyVolume: _volume.text.trim(), message: _message.text.trim()),
          );
      return true;
    });
    if (!mounted) return;
    setState(() => _busy = false);
    if (ok == true) {
      toast(context, l.enquirySent);
      for (final c in [_company, _name, _email, _volume, _message]) {
        c.clear();
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Card(
      child: ExpansionTile(
        leading: const Icon(Icons.business_rounded),
        title: Text(l.institutional),
        childrenPadding: const EdgeInsets.fromLTRB(NsSpace.s4, 0, NsSpace.s4, NsSpace.s4),
        children: [
          TextField(controller: _company, decoration: InputDecoration(labelText: l.company, errorText: _errors['company'])),
          const SizedBox(height: NsSpace.s3),
          TextField(controller: _name, decoration: InputDecoration(labelText: l.contactName, errorText: _errors['contactName'])),
          const SizedBox(height: NsSpace.s3),
          TextField(controller: _email, keyboardType: TextInputType.emailAddress, decoration: InputDecoration(labelText: l.fieldEmail, errorText: _errors['email'])),
          const SizedBox(height: NsSpace.s3),
          DropdownButtonFormField<InstitutionalEnquiryType>(
            initialValue: _type,
            decoration: InputDecoration(labelText: l.type),
            items: [
              DropdownMenuItem(value: InstitutionalEnquiryType.marketMaker, child: Text(l.instMarketMaker)),
              DropdownMenuItem(value: InstitutionalEnquiryType.institution, child: Text(l.instInstitution)),
              DropdownMenuItem(value: InstitutionalEnquiryType.broker, child: Text(l.instBroker)),
              DropdownMenuItem(value: InstitutionalEnquiryType.other, child: Text(l.reasonOther)),
            ],
            onChanged: (v) => setState(() => _type = v ?? _type),
          ),
          const SizedBox(height: NsSpace.s3),
          TextField(controller: _volume, decoration: InputDecoration(labelText: l.monthlyVolume)),
          const SizedBox(height: NsSpace.s3),
          TextField(controller: _message, maxLines: 4, decoration: InputDecoration(labelText: l.message, errorText: _errors['message'])),
          const SizedBox(height: NsSpace.s3),
          BusyButton(label: l.submit, busy: _busy, onPressed: _submit),
        ],
      ),
    );
  }
}

// ------------------------------------------------------------------ FAQ & fees

class FaqScreen extends StatelessWidget {
  const FaqScreen({super.key});
  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Scaffold(
      appBar: AppBar(title: Text(l.faqTitle)),
      body: ListView(padding: const EdgeInsets.all(NsSpace.s4), children: [
        if (context.lang == 'hi') ...[Notice(l.legalEnglishOnly), const SizedBox(height: NsSpace.s3)],
        for (final g in faqGroups) ...[
          Padding(
            padding: const EdgeInsets.only(top: NsSpace.s3, bottom: NsSpace.s2),
            child: Semantics(header: true, child: Text(g.title, style: context.text.titleMedium)),
          ),
          for (final i in g.items)
            Card(
              child: ExpansionTile(
                title: Text(i.q, style: context.text.titleSmall),
                childrenPadding: const EdgeInsets.fromLTRB(NsSpace.s4, 0, NsSpace.s4, NsSpace.s3),
                expandedAlignment: Alignment.centerLeft,
                children: [Text(i.a, style: context.text.bodyMedium?.copyWith(height: 1.5))],
              ),
            ),
        ],
        const SizedBox(height: NsSpace.s4),
        const RiskBanner(),
      ]),
    );
  }
}

class FeesScreen extends ConsumerWidget {
  const FeesScreen({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final signedIn = ref.watch(userProvider) != null;
    return Scaffold(
      appBar: AppBar(title: Text(l.feesTitle)),
      body: AsyncView(
        value: ref.watch(feesProvider),
        onRetry: () => ref.invalidate(feesProvider),
        data: (f) => ListView(padding: const EdgeInsets.all(NsSpace.s4), children: [
          SectionCard(
            padding: EdgeInsets.zero,
            child: DataTable(
              columnSpacing: NsSpace.s4,
              columns: [
                DataColumn(label: Text(l.tier)),
                DataColumn(label: Text(l.volume30d)),
                DataColumn(label: Text(l.maker), numeric: true),
                DataColumn(label: Text(l.taker), numeric: true),
              ],
              rows: [
                for (final t in f.tiers)
                  DataRow(
                    selected: signedIn && t.tier == f.userTier,
                    cells: [
                      DataCell(Text('${t.tier}${signedIn && t.tier == f.userTier ? ' ★' : ''}')),
                      DataCell(Text('≥ ${Fmt.inrCompact(t.minVolume30dInr)}')),
                      DataCell(Text(Fmt.pct((double.tryParse(t.maker) ?? 0) * 100, sign: false))),
                      DataCell(Text(Fmt.pct((double.tryParse(t.taker) ?? 0) * 100, sign: false))),
                    ],
                  ),
              ],
            ),
          ),
          if (signedIn) Padding(padding: const EdgeInsets.only(top: NsSpace.s2), child: Text('★ ${l.yourTier}', style: context.text.bodySmall)),
          const SizedBox(height: NsSpace.s3),
          KeyValueRow(l.gst, Fmt.pct((double.tryParse(f.gstRate) ?? 0) * 100, decimals: 0, sign: false)),
          KeyValueRow(l.tds, Fmt.pct((double.tryParse(f.tdsRate) ?? 0) * 100, decimals: 0, sign: false)),
          const SizedBox(height: NsSpace.s3),
          Notice(l.feesNotes),
          const SizedBox(height: NsSpace.s3),
          Notice(l.tdsNote),
        ]),
      ),
    );
  }
}

// ------------------------------------------------------------------ announcements & news

class AnnouncementsScreen extends ConsumerWidget {
  const AnnouncementsScreen({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    String cat(AnnouncementCategory c) => switch (c) {
          AnnouncementCategory.listing => l.catListing,
          AnnouncementCategory.product => l.catProduct,
          AnnouncementCategory.maintenance => l.catMaintenance,
          AnnouncementCategory.compliance => l.catCompliance,
        };
    return Scaffold(
      appBar: AppBar(title: Text(l.announcementsTitle)),
      body: AsyncView(
        value: ref.watch(announcementsProvider),
        onRetry: () => ref.invalidate(announcementsProvider),
        isEmpty: (x) => x.isEmpty,
        data: (list) => ListView.separated(
          itemCount: list.length,
          separatorBuilder: (_, _) => const Divider(height: 1),
          itemBuilder: (_, i) {
            final a = list[i];
            return ListTile(
              leading: a.pinned ? Icon(Icons.push_pin_rounded, color: context.ns.gold, semanticLabel: l.pinned) : const Icon(Icons.campaign_outlined),
              title: Text(a.title),
              subtitle: Text('${cat(a.category)} · ${Fmt.date(a.publishedAt)}\n${a.summary}', maxLines: 3, overflow: TextOverflow.ellipsis),
              isThreeLine: true,
              onTap: () => context.push('/announcements/${a.slug}'),
            );
          },
        ),
      ),
    );
  }
}

class _Article extends StatelessWidget {
  const _Article({required this.title, required this.date, required this.body, this.footer});
  final String title;
  final String date;
  final String body;
  final Widget? footer;
  @override
  Widget build(BuildContext context) => ListView(padding: const EdgeInsets.all(NsSpace.s4), children: [
        Semantics(header: true, child: Text(title, style: context.text.headlineSmall)),
        const SizedBox(height: NsSpace.s1),
        Text(Fmt.dateTime(date), style: context.text.bodySmall?.copyWith(color: context.ns.mutedForeground)),
        const SizedBox(height: NsSpace.s4),
        Prose(body),
        ?footer,
      ]);
}

class AnnouncementScreen extends ConsumerWidget {
  const AnnouncementScreen({super.key, required this.slug});
  final String slug;
  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
        appBar: AppBar(title: Text(context.l10n.announcementsTitle)),
        body: AsyncView(
          value: ref.watch(announcementProvider(slug)),
          onRetry: () => ref.invalidate(announcementProvider(slug)),
          data: (a) => _Article(title: a.title, date: a.publishedAt, body: a.body),
        ),
      );
}

class NewsScreen extends ConsumerWidget {
  const NewsScreen({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    return Scaffold(
      appBar: AppBar(title: Text(l.newsTitle)),
      body: AsyncView(
        value: ref.watch(newsProvider),
        onRetry: () => ref.invalidate(newsProvider),
        isEmpty: (x) => x.isEmpty,
        data: (list) => ListView(children: [
          Padding(padding: const EdgeInsets.all(NsSpace.s4), child: Notice(l.newsDisclaimer)),
          for (final n in list)
            ListTile(
              title: Text(n.title),
              subtitle: Text('${Fmt.date(n.publishedAt)}${n.assets.isEmpty ? '' : ' · ${n.assets.join(', ')}'}\n${n.summary}', maxLines: 3, overflow: TextOverflow.ellipsis),
              isThreeLine: true,
              onTap: () => context.push('/news/${n.slug}'),
            ),
        ]),
      ),
    );
  }
}

class NewsArticleScreen extends ConsumerWidget {
  const NewsArticleScreen({super.key, required this.slug});
  final String slug;
  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
        appBar: AppBar(title: Text(context.l10n.newsTitle)),
        body: AsyncView(
          value: ref.watch(newsItemProvider(slug)),
          onRetry: () => ref.invalidate(newsItemProvider(slug)),
          data: (n) => _Article(
            title: n.title,
            date: n.publishedAt,
            body: n.body,
            footer: Column(children: [Notice(context.l10n.newsDisclaimer), const SizedBox(height: NsSpace.s3), const RiskBanner(compact: true)]),
          ),
        ),
      );
}
