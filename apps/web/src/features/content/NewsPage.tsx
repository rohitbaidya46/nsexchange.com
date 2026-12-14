import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/api';
import { qk } from '@/api/queryKeys';
import type { NewsItem } from '@/api/types';
import { useDocumentMeta } from '@/lib/useDocumentMeta';
import { RiskDisclaimer } from '@/components/layout/RiskDisclaimer';
import { PostList, PostView, type Post } from './Posts';

const toPost = (n: NewsItem): Post => ({ ...n, tags: n.assets });

export default function NewsPage() {
  const { slug } = useParams();
  return slug ? <Detail slug={slug} /> : <List />;
}

function List() {
  useDocumentMeta({ title: 'Crypto news & explainers – NS Exchange', description: 'Short, plain-English explainers on crypto markets, fees and risks from the NS Exchange team.' });
  const q = useQuery({ queryKey: qk.news, queryFn: api.content.news, select: (d) => d.map(toPost) });
  return (
    <div className="container max-w-3xl py-8">
      <h1 className="text-3xl font-bold">Crypto news</h1>
      <p className="mt-1 text-muted-foreground">Plain-English explainers from the NS Exchange team. Not investment advice.</p>
      <div className="mt-6">
        <PostList base="/news" query={q} emptyTitle="No articles yet" />
      </div>
      <RiskDisclaimer className="mt-6" compact />
    </div>
  );
}

function Detail({ slug }: { slug: string }) {
  const q = useQuery({ queryKey: qk.newsItem(slug), queryFn: () => api.content.newsItem(slug), select: toPost });
  useDocumentMeta({ title: `${q.data?.title ?? 'News'} – NS Exchange` });
  return <PostView back="/news" backLabel="Crypto news" query={q} />;
}
