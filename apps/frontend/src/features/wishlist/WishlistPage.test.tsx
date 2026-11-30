import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fetchStoreName } from '../../app/api';
import { fetchProducts } from '../catalog/api';
import { fetchWishlist, removeFromWishlist } from './api';
import { TestIds } from '../../shared/test-ids';
import {
  createDeferred,
  goodParts,
  headphones,
  makeApiError,
  pending,
  products,
  renderApp,
} from '../../shared/test-utils';

vi.mock('../../app/api');
vi.mock('../catalog/api');
vi.mock('./api');

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(fetchStoreName).mockResolvedValue('The Tech Library');
  vi.mocked(fetchProducts).mockResolvedValue(products);
  vi.mocked(fetchWishlist).mockResolvedValue([headphones, goodParts]);
});

function main() {
  return screen.getByRole('main');
}

describe('WishlistPage', () => {
  it('AC-12: renders the "Wishlist" h1 and every item with a pressed toggle', async () => {
    renderApp({ route: '/wishlist' });

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Wishlist' }),
    ).toBeInTheDocument();
    await within(main()).findByRole('heading', {
      level: 2,
      name: headphones.name,
    });

    const items = within(within(main()).getByRole('list')).getAllByRole(
      'listitem',
    );
    expect(items).toHaveLength(2);
    [headphones, goodParts].forEach((product, index) => {
      const item = items[index];
      if (!item) throw new Error(`missing list item ${index}`);
      expect(
        within(item).getByRole('heading', { level: 2, name: product.name }),
      ).toBeInTheDocument();
      expect(
        within(item).getByRole('button', {
          name: `Remove ${product.name} from wishlist`,
        }),
      ).toHaveAttribute('aria-pressed', 'true');
    });
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  it('AC-12: removes an item from the list optimistically', async () => {
    const user = userEvent.setup();
    const request = createDeferred<undefined>();
    vi.mocked(removeFromWishlist).mockReturnValue(request.promise);
    vi.mocked(fetchWishlist)
      .mockResolvedValueOnce([headphones, goodParts])
      .mockResolvedValue([goodParts]);
    renderApp({ route: '/wishlist' });

    await user.click(
      await screen.findByRole('button', {
        name: `Remove ${headphones.name} from wishlist`,
      }),
    );

    await waitFor(() =>
      expect(
        within(main()).queryByRole('heading', { name: headphones.name }),
      ).not.toBeInTheDocument(),
    );
    expect(
      within(main()).getByRole('heading', { level: 2, name: goodParts.name }),
    ).toBeInTheDocument();
    expect(
      await within(screen.getByRole('navigation')).findByRole('link', {
        name: 'Wishlist, 1 item',
      }),
    ).toBeInTheDocument();
    expect(vi.mocked(removeFromWishlist).mock.lastCall?.[0]).toBe(
      headphones.id,
    );

    request.resolve(undefined);
    await waitFor(() => expect(fetchWishlist).toHaveBeenCalledTimes(2));
    expect(
      within(main()).queryByRole('heading', { name: headphones.name }),
    ).not.toBeInTheDocument();
  });

  it('AC-12: shows the empty state once the last item is removed', async () => {
    const user = userEvent.setup();
    vi.mocked(removeFromWishlist).mockReturnValue(pending());
    vi.mocked(fetchWishlist).mockResolvedValue([headphones]);
    renderApp({ route: '/wishlist' });

    await user.click(
      await screen.findByRole('button', {
        name: `Remove ${headphones.name} from wishlist`,
      }),
    );

    expect(
      await screen.findByText('Your wishlist is empty'),
    ).toBeInTheDocument();
  });

  it('AC-12: shows "Your wishlist is empty" with a "Browse products" link to /', async () => {
    const user = userEvent.setup();
    vi.mocked(fetchWishlist).mockResolvedValue([]);
    const { router } = renderApp({ route: '/wishlist' });

    expect(
      await screen.findByText('Your wishlist is empty'),
    ).toBeInTheDocument();
    const browse = within(main()).getByRole('link', {
      name: 'Browse products',
    });
    expect(browse).toHaveAttribute('href', '/');

    await user.click(browse);

    expect(router.state.location.pathname).toBe('/');
  });

  it('AC-12: shows loading skeletons while the wishlist is pending', async () => {
    vi.mocked(fetchWishlist).mockReturnValue(pending());

    renderApp({ route: '/wishlist' });

    expect(await screen.findByTestId(TestIds.loadingGrid)).toBeInTheDocument();
    expect(within(main()).queryAllByRole('article')).toHaveLength(0);
  });

  it('AC-12: shows the user message with "Try again" on error, and retrying refetches', async () => {
    const user = userEvent.setup();
    vi.mocked(fetchWishlist).mockRejectedValueOnce(
      makeApiError(0, 'NETWORK_ERROR'),
    );
    renderApp({ route: '/wishlist' });

    expect(await within(main()).findByRole('alert')).toHaveTextContent(
      "Can't reach the server. Check your connection and try again.",
    );

    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(
      await within(main()).findByRole('heading', {
        level: 2,
        name: headphones.name,
      }),
    ).toBeInTheDocument();
    expect(fetchWishlist).toHaveBeenCalledTimes(2);
    expect(within(main()).queryByRole('alert')).not.toBeInTheDocument();
  });

  it('AC-25: moves focus to the "Wishlist" heading after removing an item', async () => {
    const user = userEvent.setup();
    vi.mocked(removeFromWishlist).mockResolvedValue(undefined);
    vi.mocked(fetchWishlist)
      .mockResolvedValueOnce([headphones, goodParts])
      .mockResolvedValue([goodParts]);
    renderApp({ route: '/wishlist' });

    const removeButton = await screen.findByRole('button', {
      name: `Remove ${headphones.name} from wishlist`,
    });
    await user.click(removeButton);

    await waitFor(() =>
      expect(
        within(main()).queryByRole('heading', { name: headphones.name }),
      ).not.toBeInTheDocument(),
    );
    await waitFor(() =>
      expect(
        screen.getByRole('heading', { level: 1, name: 'Wishlist' }),
      ).toHaveFocus(),
    );
  });

  it('AC-25: moves focus to the "Wishlist" heading after removing the last item', async () => {
    const user = userEvent.setup();
    vi.mocked(removeFromWishlist).mockResolvedValue(undefined);
    vi.mocked(fetchWishlist)
      .mockResolvedValueOnce([headphones])
      .mockResolvedValue([]);
    renderApp({ route: '/wishlist' });

    await user.click(
      await screen.findByRole('button', {
        name: `Remove ${headphones.name} from wishlist`,
      }),
    );

    expect(
      await screen.findByText('Your wishlist is empty'),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.getByRole('heading', { level: 1, name: 'Wishlist' }),
      ).toHaveFocus(),
    );
  });
});
