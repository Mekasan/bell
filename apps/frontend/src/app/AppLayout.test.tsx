import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fetchStoreName } from './api';
import { fetchProducts } from '../features/catalog/api';
import { fetchWishlist } from '../features/wishlist/api';
import {
  abortSignalIn,
  flushAsyncWork,
  goodParts,
  headphones,
  makeApiError,
  pending,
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

  it('AC-23: shows the wishlist link without a count when the wishlist request fails', async () => {
    vi.mocked(fetchWishlist).mockRejectedValue(
      makeApiError(0, 'NETWORK_ERROR'),
    );

    renderApp({ route: '/' });

    const nav = screen.getByRole('navigation');
    expect(
      await within(nav).findByRole('link', { name: 'Wishlist' }),
    ).toHaveAttribute('href', '/wishlist');
    expect(
      within(nav).queryByRole('link', { name: /^Wishlist, \d+ items?$/ }),
    ).not.toBeInTheDocument();
    expect(within(nav).queryByText('0')).not.toBeInTheDocument();
  });

  it('AC-23: shows exactly one error notification with the user message when the wishlist request fails', async () => {
    const user = userEvent.setup();
    vi.mocked(fetchWishlist).mockRejectedValue(
      makeApiError(0, 'NETWORK_ERROR'),
    );

    renderApp({ route: '/' });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(
      "Can't reach the server. Check your connection and try again.",
    );
    expect(
      screen.queryByText('Raw server message that must never reach the user'),
    ).not.toBeInTheDocument();

    // Notifications are queued: a duplicate would only appear after dismissing this one.
    await user.click(within(alert).getByRole('button', { name: 'Close' }));
    await waitFor(() =>
      expect(screen.queryByRole('alert')).not.toBeInTheDocument(),
    );
    await flushAsyncWork();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it("AC-22: passes React Query's abort signal to fetchStoreName", async () => {
    vi.mocked(fetchStoreName).mockReturnValue(pending());
    const { queryClient } = renderApp({ route: '/' });
    await waitFor(() => expect(fetchStoreName).toHaveBeenCalled());

    const signal = abortSignalIn(vi.mocked(fetchStoreName).mock.lastCall);
    expect(signal).toBeInstanceOf(AbortSignal);
    expect(signal?.aborted).toBe(false);

    await act(() => queryClient.cancelQueries());

    expect(signal?.aborted).toBe(true);
  });
});
