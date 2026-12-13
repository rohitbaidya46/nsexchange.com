import { isRouteErrorResponse, Link, useRouteError } from 'react-router-dom';
import { Button } from '@/components/ui/button';

export function RouteError() {
  const err = useRouteError();
  // A new deploy can remove old lazy chunks; reload once to pick up the new build.
  const chunkFailed = err instanceof Error && /dynamically imported module|Loading chunk/i.test(err.message);
  return (
    <div className="container flex min-h-screen flex-col items-center justify-center gap-3 text-center">
      <h1 className="text-2xl font-bold">{chunkFailed ? 'A new version is available' : 'Something went wrong'}</h1>
      <p className="text-muted-foreground">
        {isRouteErrorResponse(err) ? `${err.status} ${err.statusText}` : chunkFailed ? 'Please reload to continue.' : 'Please try again.'}
      </p>
      <div className="flex gap-2">
        <Button onClick={() => window.location.reload()}>Reload</Button>
        <Button variant="outline" asChild>
          <Link to="/">Home</Link>
        </Button>
      </div>
    </div>
  );
}
