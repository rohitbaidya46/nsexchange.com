import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/api';
import { qk } from '@/api/queryKeys';
import type { Announcement, AnnouncementCategory } from '@/api/types';
import { Button } from '@/components/ui/button';
import { useDocumentMeta } from '@/lib/useDocumentMeta';
import { PostList, PostView, type Post } from './Posts';

const CATEGORY: Record<AnnouncementCategory, string> = { listing: 'Listing', product: 'Product', maintenance: 'Maintenance', compliance: 'Compliance' };
const toPost = (a: Announcement): Post => ({ ...a, tags: [CATEGORY[a.category]] });

export default function AnnouncementsPage() {
  const { slug } = useParams();
  return slug ? <Detail slug={slug} /> : <List />;
}

function List() {
  useDocumentMeta({ title: 'Announcements – NS Exchange', description: 'Product updates, new listings, maintenance windows and compliance notices from NS Exchange.' });
  const [cat, setCat] = useState<AnnouncementCategory | 'all'>('all');
  const q = useQuery({ queryKey: qk.announcements, queryFn: api.content.announcements, select: (d) => d.filter((a) => cat === 'all' || a.category === cat).map(toPost) });
  return (
    <div className="container max-w-3xl py-8">
      <h1 className="text-3xl font-bold">Announcements</h1>
      <p className="mt-1 text-muted-foreground">Product updates, listings, maintenance and compliance notices. All times are in IST.</p>
      <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Filter by category">
        {(['all', ...Object.keys(CATEGORY)] as const).map((c) => (
          <Button key={c} size="sm" variant={cat === c ? 'default' : 'outline'} aria-pressed={cat === c} onClick={() => setCat(c as AnnouncementCategory | 'all')}>
            {c === 'all' ? 'All' : CATEGORY[c as AnnouncementCategory]}
          </Button>
        ))}
      </div>
      <div className="mt-4">
        <PostList base="/announcements" query={q} emptyTitle="No announcements in this category" />
      </div>
    </div>
  );
}

function Detail({ slug }: { slug: string }) {
  const q = useQuery({ queryKey: qk.announcement(slug), queryFn: () => api.content.announcement(slug), select: toPost });
  useDocumentMeta({ title: `${q.data?.title ?? 'Announcement'} – NS Exchange` });
  return <PostView back="/announcements" backLabel="Announcements" query={q} />;
}
