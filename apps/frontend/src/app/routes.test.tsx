import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fetchStoreName } from './api';
import { fetchProducts } from '../features/catalog/api';
import { fetchWishlist } from '../features/wishlist/api';
import { headphones, products, renderApp } from '../shared/test-utils';

vi.mock('./api');
vi.mock('../features/catalog/api');
vi.mock('../features/wishlist/api');

beforeEach(() => {
  vi.resetAllMocks();
  document.title = '';
  vi.mocked(fetchStoreName).mockResolvedValue('The Tech Library');
  vi.mocked(fetchProducts).mockResolvedValue(products);
  vi.mocked(fetchWishlist).mockResolvedValue([headphones]);
});

describe('unknown route', () => {
  it('AC-13: shows the "Page not found" h1', async () => {
    renderApp({ route: '/does/not/exist' });

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Page not found' }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  it('AC-13: offers a link home inside the main content', async () => {
    const user = userEvent.setup();
    const { router } = renderApp({ route: '/does/not/exist' });

    await screen.findByRole('heading', { level: 1, name: 'Page not found' });
    const homeLinks = within(screen.getByRole('main'))
      .getAllByRole('link')
      .filter((link) => link.getAttribute('href') === '/');
    expect(homeLinks).toHaveLength(1);

    const [homeLink] = homeLinks;
    if (!homeLink) throw new Error('home link missing');
    await user.click(homeLink);

    expect(router.state.location.pathname).toBe('/');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Products' }),
    ).toBeInTheDocument();
  });
});

describe('document title', () => {
  it('AC-14: is "Products" on the catalog page', async () => {
    renderApp({ route: '/' });

    await waitFor(() => expect(document.title).toBe('Products'));
  });

  it('AC-14: is "Wishlist" on the wishlist page', async () => {
    renderApp({ route: '/wishlist' });

    await waitFor(() => expect(document.title).toBe('Wishlist'));
  });

  it('AC-14: is "Page not found" on an unknown route', async () => {
    renderApp({ route: '/nope' });

    await waitFor(() => expect(document.title).toBe('Page not found'));
  });

  it('AC-14: follows client-side navigation between pages', async () => {
    const user = userEvent.setup();
    renderApp({ route: '/' });
    await waitFor(() => expect(document.title).toBe('Products'));

    await user.click(
      await screen.findByRole('link', { name: 'Wishlist, 1 item' }),
    );
    await waitFor(() => expect(document.title).toBe('Wishlist'));

    await user.click(screen.getByRole('link', { name: 'Products' }));
    await waitFor(() => expect(document.title).toBe('Products'));
  });
});
