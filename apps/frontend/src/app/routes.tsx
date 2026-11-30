import type { RouteObject } from 'react-router';
import { CatalogPage } from '../features/catalog/CatalogPage';
import { WishlistPage } from '../features/wishlist';
import { AppLayout } from './AppLayout';
import { ErrorFallback } from './ErrorFallback';
import { NotFoundPage } from './NotFoundPage';

/** Every page, including "not found", renders inside the layout. */
export const routes: RouteObject[] = [
  {
    element: <AppLayout />,
    // Catches what the layout's own boundary cannot: errors in the layout itself.
    errorElement: <ErrorFallback />,
    children: [
      { index: true, element: <CatalogPage /> },
      { path: 'wishlist', element: <WishlistPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
