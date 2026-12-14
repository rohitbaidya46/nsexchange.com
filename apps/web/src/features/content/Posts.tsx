import { Link } from 'react-router-dom';
import type { UseQueryResult } from '@tanstack/react-query';
import { ArrowLeft, Pin } from 'lucide-react';
import { Badge } from '@/components/ui/misc';
import { EmptyState, LoadingRows, QueryState } from '@/components/ui/states';
import { formatIstDate } from '@/lib/ist';

export interface Post {
  id: string;
  slug: string;
  title: string;
  summary: string;
  body: string;
  publishedAt: string;
  pinned?: boolean;
  tags: string[];
}

export function PostList({ base, query, emptyTitle }: { base: string; query: UseQueryResult<Post[]>; emptyTitle: string }) {
  return (
    <QueryState query={query} loading={<LoadingRows rows={5} />} isEmpty={(d) => !d.length} empty={<EmptyState title={emptyTitle} />}>
      {(list) => (
        <ul className="divide-y rounded-lg border bg-card">
          {list.map((p) => (
            <li key={p.id}>
              <Link to={`${base}/${p.slug}`} className="block p-4 hover:bg-muted/40">
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  {p.pinned && (
                    <span className="inline-flex items-center gap-1 font-medium text-accent">
                      <Pin className="h-3 w-3" aria-hidden /> Pinned
                    </span>
                  )}
                  <time dateTime={p.publishedAt}>{formatIstDate(Date.parse(p.publishedAt))}</time>
                  {p.tags.map((t) => (
                    <Badge key={t}>{t}</Badge>
                  ))}
                </div>
                <h2 className="mt-1 text-lg font-semibold">{p.title}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{p.summary}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </QueryState>
  );
}

export function PostView({ back, backLabel, query }: { back: string; backLabel: string; query: UseQueryResult<Post> }) {
  return (
    <div className="container max-w-3xl py-8">
      <Link to={back} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden /> {backLabel}
      </Link>
      <QueryState query={query} loading={<LoadingRows rows={6} className="mt-6" />}>
        {(p) => (
          <article className="mt-4">
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <time dateTime={p.publishedAt}>{formatIstDate(Date.parse(p.publishedAt))}</time>
              {p.tags.map((t) => (
                <Badge key={t}>{t}</Badge>
              ))}
            </div>
            <h1 className="mt-2 text-3xl font-bold">{p.title}</h1>
            <p className="mt-3 text-lg text-muted-foreground">{p.summary}</p>
            <div className="mt-6 space-y-4 leading-relaxed">
              {p.body.split(/\n\n+/).map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </div>
          </article>
        )}
      </QueryState>
    </div>
  );
}
