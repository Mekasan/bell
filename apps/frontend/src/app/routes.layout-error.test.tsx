import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { fetchStoreName } from './api';
import { fetchProducts } from '../features/catalog/api';
import { fetchWishlist } from '../features/wishlist/api';
import { products, renderApp } from '../shared/test-utils';

vi.mock('./api');
vi.mock('../features/catalog/api');
vi.mock('../features/wishlist/api');
// The layout itself fails to render: only the root route can catch this.
vi.mock('./AppLayout', () => ({
  AppLayout: function AppLayout(): never {
    throw new Error('Layout render failure');
  },
}));

beforeEach(() => {
  vi.resetAllMocks();
  // React and React Router report caught render errors through console.error.
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.mocked(fetchStoreName).mockResolvedValue('The Tech Library');
  vi.mocked(fetchProducts).mockResolvedValue(products);
  vi.mocked(fetchWishlist).mockResolvedValue([]);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('root route errorElement', () => {
  it('AC-20: shows the app fallback when the layout throws while rendering', async () => {
    renderApp({ route: '/' });

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Something went wrong',
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument();
    expect(
      screen.queryByText(/Unexpected Application Error/),
    ).not.toBeInTheDocument();
  });

  it('AC-20: shows the app fallback for a layout error on any route', async () => {
    renderApp({ route: '/wishlist' });

    expect(
      await screen.findByRole('button', { name: 'Reload' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Something went wrong')).toBeInTheDocument();
  });
});
