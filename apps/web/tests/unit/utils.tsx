import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router-dom';
import { AppProviders, createQueryClient } from '@/app/providers';

export function renderWithProviders(ui: React.ReactElement, { route = '/' }: { route?: string } = {}) {
  const routes: RouteObject[] = [{ path: '*', element: ui }];
  return renderRoutes(routes, route);
}

export function renderRoutes(routes: RouteObject[], route = '/') {
  const router = createMemoryRouter(routes, { initialEntries: [route] });
  const client = createQueryClient();
  client.setDefaultOptions({ queries: { retry: false, staleTime: Infinity }, mutations: { retry: false } });
  const utils = render(
    <AppProviders client={client}>
      <RouterProvider router={router} />
    </AppProviders>,
  );
  return { ...utils, router, client };
}
