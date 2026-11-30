import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createBrowserRouter, type RouteObject } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { Layout } from './components/Layout';
import { AnnouncerProvider } from './lib/announcer';
import { AthletesPage } from './pages/AthletesPage';
import { LogPage } from './pages/LogPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { SessionFormPage } from './pages/SessionFormPage';

export const routes: RouteObject[] = [
  {
    element: <Layout />,
    children: [
      { index: true, element: <LogPage /> },
      { path: 'athletes', element: <AthletesPage /> },
      { path: 'sessions/new', element: <SessionFormPage /> },
      { path: 'sessions/:id/edit', element: <SessionFormPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { staleTime: 15_000, refetchOnWindowFocus: false } },
  });
}

type Router = ReturnType<typeof createBrowserRouter>;

export function App({ router, queryClient }: { router: Router; queryClient: QueryClient }) {
  return (
    <QueryClientProvider client={queryClient}>
      <AnnouncerProvider>
        <RouterProvider router={router} />
      </AnnouncerProvider>
    </QueryClientProvider>
  );
}
