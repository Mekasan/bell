import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fetchStoreName } from './api';
import { fetchProducts } from '../features/catalog/api';
import { fetchWishlist } from '../features/wishlist/api';
import {
  goodParts,
  headphones,
  makeApiError,
  products,
  renderApp,
} from '../shared/test-utils';

vi.mock('./api');
vi.mock('../features/catalog/api');
vi.mock('../features/wishlist/api');

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(fetchStoreName).mockResolvedValue('The Tech Library');
  vi.mocked(fetchProducts).mockResolvedValue(products);
  vi.mocked(fetchWishlist).mockResolvedValue([]);
});

describe('AppLayout', () => {
  it('AC-4: shows the store name in the header', async () => {
    renderApp({ route: '/' });

    const header = screen.getByRole('banner');
    expect(
      await within(header).findByText('The Tech Library'),
    ).toBeInTheDocument();
  });

  it('AC-4: falls back to "Product Library" when the store name request fails', async () => {
    vi.mocked(fetchStoreName).mockRejectedValue(
      makeApiError(500, 'INTERNAL_ERROR'),
    );

    renderApp({ route: '/' });

    await waitFor(() => expect(fetchStoreName).toHaveBeenCalled());
    expect(
      await within(screen.getByRole('banner')).findByText('Product Library'),
    ).toBeInTheDocument();
    expect(screen.queryByText('The Tech Library')).not.toBeInTheDocument();
  });

  it('AC-4: has a navigation landmark with links to Products and Wishlist', async () => {
    renderApp({ route: '/' });

    const nav = screen.getByRole('navigation');
    expect(within(nav).getByRole('link', { name: 'Products' })).toHaveAttribute(
      'href',
      '/',
    );
    expect(
      await within(nav).findByRole('link', { name: 'Wishlist, 0 items' }),
    ).toHaveAttribute('href', '/wishlist');
  });

  it('AC-4: names the wishlist link with the item count (plural)', async () => {
    vi.mocked(fetchWishlist).mockResolvedValue([headphones, goodParts]);

    renderApp({ route: '/' });

    expect(
      await within(screen.getByRole('navigation')).findByRole('link', {
        name: 'Wishlist, 2 items',
      }),
    ).toBeInTheDocument();
  });

  it('AC-4: names the wishlist link with the item count (singular)', async () => {
    vi.mocked(fetchWishlist).mockResolvedValue([headphones]);

    renderApp({ route: '/' });

    expect(
      await within(screen.getByRole('navigation')).findByRole('link', {
        name: 'Wishlist, 1 item',
      }),
    ).toBeInTheDocument();
  });

  it('AC-4: renders the skip link as the first tab stop', async () => {
    const user = userEvent.setup();
    renderApp({ route: '/' });

    await user.tab();

    expect(
      screen.getByRole('link', { name: 'Skip to main content' }),
    ).toHaveFocus();
  });

  it('AC-4: points the skip link at the focusable main landmark', () => {
    renderApp({ route: '/' });

    const skipLink = screen.getByRole('link', { name: 'Skip to main content' });
    const href = skipLink.getAttribute('href') ?? '';
    expect(href).toMatch(/^#.+/);

    const main = screen.getByRole('main');
    expect(document.getElementById(href.slice(1))).toBe(main);
    expect(main).toHaveAttribute('tabindex', '-1');
  });

  it('AC-4: navigates to the wishlist page through the nav link', async () => {
    const user = userEvent.setup();
    vi.mocked(fetchWishlist).mockResolvedValue([headphones]);
    const { router } = renderApp({ route: '/' });

    await user.click(
      await within(screen.getByRole('navigation')).findByRole('link', {
        name: 'Wishlist, 1 item',
      }),
    );

    expect(router.state.location.pathname).toBe('/wishlist');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Wishlist' }),
    ).toBeInTheDocument();
  });
});
