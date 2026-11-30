import type { ReactElement, ReactNode } from 'react';
import { render, type RenderResult } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { createMemoryRouter, type RouteObject } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { NotificationsProvider } from '../notifications';
import { routes } from '../../app/routes';

const testTheme = createTheme({ cssVariables: true });

export type TestRouter = ReturnType<typeof createMemoryRouter>;

/**
 * Fresh client per test: no retries (failures surface immediately), data never
 * goes stale or garbage-collected on its own, so every request in a test is
 * caused by the behaviour under test (mount, key change, refetch, invalidation).
 */
export function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: Infinity, gcTime: Infinity },
      mutations: { retry: false },
    },
  });
}

interface TestProvidersProps {
  queryClient: QueryClient;
  children: ReactNode;
}

export function TestProviders({ queryClient, children }: TestProvidersProps) {
  return (
    <ThemeProvider theme={testTheme}>
      <QueryClientProvider client={queryClient}>
        <NotificationsProvider>{children}</NotificationsProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

/** Wrapper for `renderHook`: query client, theme and notifications, no router. */
export function createWrapper(queryClient: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <TestProviders queryClient={queryClient}>{children}</TestProviders>;
  };
}

export interface RenderWithRouterResult extends RenderResult {
  router: TestRouter;
  queryClient: QueryClient;
}

function renderRoutes(
  routeObjects: RouteObject[],
  route: string,
  queryClient: QueryClient,
): RenderWithRouterResult {
  const router = createMemoryRouter(routeObjects, { initialEntries: [route] });
  const result = render(
    <TestProviders queryClient={queryClient}>
      <RouterProvider router={router} />
    </TestProviders>,
  );
  return { ...result, router, queryClient };
}

export interface RenderOptions {
  route?: string;
  queryClient?: QueryClient;
}

/** Renders a single element at any path inside a memory router with all providers. */
export function renderWithProviders(
  ui: ReactElement,
  { route = '/', queryClient = createTestQueryClient() }: RenderOptions = {},
): RenderWithRouterResult {
  return renderRoutes([{ path: '*', element: ui }], route, queryClient);
}

/** Renders the real application `routes` in a memory router with all providers. */
export function renderApp({
  route = '/',
  queryClient = createTestQueryClient(),
}: RenderOptions = {}): RenderWithRouterResult {
  return renderRoutes(routes, route, queryClient);
}

/** Current URL query of the router as a plain object (order-independent). */
export function currentSearch(router: TestRouter): Record<string, string> {
  return Object.fromEntries(new URLSearchParams(router.state.location.search));
}
