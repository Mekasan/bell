import type { RouteObject } from 'react-router';
import { CatalogPage } from '../features/catalog/CatalogPage';
import { WishlistPage } from '../features/wishlist/WishlistPage';
import { AppLayout } from './AppLayout';
import { NotFoundPage } from './NotFoundPage';

/** Every page, including "not found", renders inside the layout. */
export const routes: RouteObject[] = [
  {
    element: <AppLayout />,
    children: [
      { index: true, element: <CatalogPage /> },
      { path: 'wishlist', element: <WishlistPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
