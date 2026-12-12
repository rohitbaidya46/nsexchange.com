import { useEffect } from 'react';

/** Sets the page title, description and robots meta for a route. */
export function useDocumentMeta({ title, description, noindex }: { title: string; description?: string; noindex?: boolean }) {
  useEffect(() => {
    const prevTitle = document.title;
    document.title = title;
    const desc = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const prevDesc = desc?.content;
    if (desc && description) desc.content = description;
    let robots = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    const prevRobots = robots?.content;
    if (noindex) {
      if (!robots) {
        robots = document.createElement('meta');
        robots.name = 'robots';
        document.head.appendChild(robots);
      }
      robots.content = 'noindex, nofollow';
    }
    return () => {
      document.title = prevTitle;
      if (desc && prevDesc !== undefined) desc.content = prevDesc;
      if (noindex && robots) robots.content = prevRobots ?? 'index, follow';
    };
  }, [title, description, noindex]);
}
