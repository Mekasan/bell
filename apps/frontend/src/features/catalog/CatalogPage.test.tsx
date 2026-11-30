import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SEARCH_MAX_LENGTH, type Product } from '@catalog/shared';
import { fetchStoreName } from '../../app/api';
import { fetchProducts } from './api';
import {
  addToWishlist,
  fetchWishlist,
  removeFromWishlist,
} from '../wishlist/api';
import { TestIds } from '../../shared/test-ids';
import {
  abortSignalIn,
  createDeferred,
  currentSearch,
  flushAsyncWork,
  goodParts,
  headphones,
  makeApiError,
  makeProducts,
  pending,
  products,
  renderApp,
  standingDesk,
  tShirt,
  type TestRouter,
} from '../../shared/test-utils';

vi.mock('../../app/api');
vi.mock('./api');
vi.mock('../wishlist/api');

const GENERIC = 'Something went wrong. Please try again.';
const RAW_SERVER_MESSAGE = 'Raw server message that must never reach the user';

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(fetchStoreName).mockResolvedValue('The Tech Library');
  vi.mocked(fetchProducts).mockResolvedValue(products);
  vi.mocked(fetchWishlist).mockResolvedValue([]);
});

function productRequests() {
  return vi.mocked(fetchProducts).mock.calls.map(([query]) => query);
}

function lastProductRequest() {
  return vi.mocked(fetchProducts).mock.lastCall?.[0];
}

function main() {
  return screen.getByRole('main');
}

function typeFilter() {
  return screen.getByRole('group', { name: 'Product type' });
}

function searchBox() {
  return screen.getByRole('searchbox', { name: 'Search products' });
}

async function waitForProducts(list: Product[] = products) {
  const [first] = list;
  if (!first) throw new Error('waitForProducts needs at least one product');
  await within(main()).findByRole('heading', { level: 2, name: first.name });
}

function navWishlistLink(name: string) {
  return within(screen.getByRole('navigation')).findByRole('link', { name });
}

/** Records every URL query the router goes through, to prove intermediate values never appear. */
function recordSearchHistory(router: TestRouter): string[] {
  const history: string[] = [];
  router.subscribe((state) => history.push(state.location.search));
  return history;
}

describe('CatalogPage', () => {
  describe('rendering', () => {
    it('AC-5: renders the "Products" h1', async () => {
      renderApp({ route: '/' });

      expect(
        await screen.findByRole('heading', { level: 1, name: 'Products' }),
      ).toBeInTheDocument();
      await waitForProducts();
      expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    });

    it('AC-5: renders every product as a list item with name (h2), type, price, image and wishlist toggle', async () => {
      renderApp({ route: '/' });
      await waitForProducts();

      const list = within(main()).getByRole('list');
      const items = within(list).getAllByRole('listitem');
      expect(items).toHaveLength(products.length);

      const expectedPrices = ['$79.99', '$29.99', '$19.99', '$1,234.50'];
      products.forEach((product, index) => {
        const item = items[index];
        if (!item) throw new Error(`missing list item ${index}`);
        const scope = within(item);
        expect(
          scope.getByRole('heading', { level: 2, name: product.name }),
        ).toBeInTheDocument();
        expect(scope.getByText(product.type)).toBeInTheDocument();
        expect(
          scope.getByText(expectedPrices[index] ?? ''),
        ).toBeInTheDocument();
        expect(
          scope.getByRole('img', { name: product.name }),
        ).toBeInTheDocument();
        expect(
          scope.getByRole('button', {
            name: `Add ${product.name} to wishlist`,
          }),
        ).toHaveAttribute('aria-pressed', 'false');
      });
    });

    it('AC-5: marks products that are already in the wishlist as pressed', async () => {
      vi.mocked(fetchWishlist).mockResolvedValue([standingDesk]);

      renderApp({ route: '/' });

      expect(
        await screen.findByRole('button', {
          name: 'Remove Standing Desk from wishlist',
        }),
      ).toHaveAttribute('aria-pressed', 'true');
      expect(
        screen.getByRole('button', {
          name: 'Add Wireless Headphones to wishlist',
        }),
      ).toHaveAttribute('aria-pressed', 'false');
    });
  });

  describe('filter and search', () => {
    it('AC-6: requests all products with an empty query by default', async () => {
      renderApp({ route: '/' });
      await waitForProducts();

      expect(productRequests()).toEqual([{}]);
      expect(
        within(typeFilter()).getByRole('button', { name: 'All' }),
      ).toHaveAttribute('aria-pressed', 'true');
    });

    it('AC-6: offers All and the three product types in the "Product type" group', async () => {
      renderApp({ route: '/' });
      await waitForProducts();

      const names = within(typeFilter())
        .getAllByRole('button')
        .map((button) => button.textContent);
      expect(names).toEqual(['All', 'Electronics', 'Books', 'Clothing']);
    });

    it('AC-6: choosing Books sets ?type=Books and requests { type: "Books" }', async () => {
      const user = userEvent.setup();
      const { router } = renderApp({ route: '/' });
      await waitForProducts();

      await user.click(
        within(typeFilter()).getByRole('button', { name: 'Books' }),
      );

      expect(currentSearch(router)).toEqual({ type: 'Books' });
      await waitFor(() =>
        expect(lastProductRequest()).toEqual({ type: 'Books' }),
      );
      expect(
        within(typeFilter()).getByRole('button', { name: 'Books' }),
      ).toHaveAttribute('aria-pressed', 'true');
      expect(
        within(typeFilter()).getByRole('button', { name: 'All' }),
      ).toHaveAttribute('aria-pressed', 'false');
    });

    it('AC-6: choosing All removes the type from the URL and the request', async () => {
      const user = userEvent.setup();
      const { router } = renderApp({ route: '/?type=Books&search=code' });
      await waitForProducts();

      await user.click(
        within(typeFilter()).getByRole('button', { name: 'All' }),
      );

      expect(currentSearch(router)).toEqual({ search: 'code' });
      await waitFor(() =>
        expect(lastProductRequest()).toEqual({ search: 'code' }),
      );
    });

    it('AC-6: typing a search updates ?search= only after the debounce and requests it once', async () => {
      const user = userEvent.setup();
      const { router } = renderApp({ route: '/' });
      await waitForProducts();
      const history = recordSearchHistory(router);

      await user.type(searchBox(), 'code');
      const typedAt = performance.now();
      expect(currentSearch(router)).toEqual({});

      await waitFor(() =>
        expect(currentSearch(router)).toEqual({ search: 'code' }),
      );
      expect(performance.now() - typedAt).toBeGreaterThanOrEqual(250);
      await waitFor(() =>
        expect(lastProductRequest()).toEqual({ search: 'code' }),
      );

      // No intermediate value (?search=c, ?search=co, ...) ever reached the URL.
      expect(
        history.filter((search) => search !== '' && search !== '?search=code'),
      ).toEqual([]);
      expect(productRequests()).toEqual([{}, { search: 'code' }]);
    });

    it('AC-6: keeps the type when a search is typed', async () => {
      const user = userEvent.setup();
      const { router } = renderApp({ route: '/?type=Books' });
      await waitForProducts();

      await user.type(searchBox(), 'parts');

      await waitFor(() =>
        expect(currentSearch(router)).toEqual({
          type: 'Books',
          search: 'parts',
        }),
      );
      await waitFor(() =>
        expect(lastProductRequest()).toEqual({
          type: 'Books',
          search: 'parts',
        }),
      );
    });

    it('AC-6: clearing the search removes it from the URL and the request', async () => {
      const user = userEvent.setup();
      const { router } = renderApp({ route: '/?search=code' });
      await waitForProducts();

      await user.clear(searchBox());

      await waitFor(() => expect(currentSearch(router)).toEqual({}));
      await waitFor(() => expect(lastProductRequest()).toEqual({}));
    });

    it('AC-6: opening /?type=Books&search=code initialises the controls and the first request', async () => {
      renderApp({ route: '/?type=Books&search=code' });
      await waitForProducts();

      expect(
        within(typeFilter()).getByRole('button', { name: 'Books' }),
      ).toHaveAttribute('aria-pressed', 'true');
      expect(searchBox()).toHaveValue('code');
      expect(productRequests()).toEqual([{ type: 'Books', search: 'code' }]);
    });

    it('AC-6: treats an unknown type in the URL (/?type=Toys) as All', async () => {
      renderApp({ route: '/?type=Toys' });
      await waitForProducts();

      expect(
        within(typeFilter()).getByRole('button', { name: 'All' }),
      ).toHaveAttribute('aria-pressed', 'true');
      expect(productRequests()).toEqual([{}]);
    });

    it('AC-6: keeps the previous results visible while a new filter is loading', async () => {
      const user = userEvent.setup();
      renderApp({ route: '/' });
      await waitForProducts();
      vi.mocked(fetchProducts).mockReturnValue(pending());

      await user.click(
        within(typeFilter()).getByRole('button', { name: 'Books' }),
      );

      await waitFor(() =>
        expect(lastProductRequest()).toEqual({ type: 'Books' }),
      );
      expect(
        within(main()).getByRole('heading', {
          level: 2,
          name: headphones.name,
        }),
      ).toBeInTheDocument();
      expect(screen.queryByTestId(TestIds.loadingGrid)).not.toBeInTheDocument();
    });

    it('AC-18: keeps a trailing space typed before a pause longer than the debounce', async () => {
      const user = userEvent.setup();
      const { router } = renderApp({ route: '/' });
      await waitForProducts();

      await user.type(searchBox(), 'clean ');
      await waitFor(() =>
        expect(currentSearch(router)).toEqual({ search: 'clean' }),
      );
      await flushAsyncWork();

      expect(searchBox()).toHaveValue('clean ');

      await user.type(searchBox(), 'code');

      expect(searchBox()).toHaveValue('clean code');
      await waitFor(() =>
        expect(currentSearch(router)).toEqual({ search: 'clean code' }),
      );
      await waitFor(() =>
        expect(lastProductRequest()).toEqual({ search: 'clean code' }),
      );
      expect(searchBox()).toHaveValue('clean code');
      expect(productRequests()).toEqual([
        {},
        { search: 'clean' },
        { search: 'clean code' },
      ]);
    });

    it('AC-18: keeps leading spaces in the field while the URL and request get the trimmed value', async () => {
      const user = userEvent.setup();
      const { router } = renderApp({ route: '/' });
      await waitForProducts();

      await user.type(searchBox(), '  code');
      await waitFor(() =>
        expect(currentSearch(router)).toEqual({ search: 'code' }),
      );
      await waitFor(() =>
        expect(lastProductRequest()).toEqual({ search: 'code' }),
      );
      await flushAsyncWork();

      expect(searchBox()).toHaveValue('  code');
    });

    it('AC-19: limits the search field to SEARCH_MAX_LENGTH characters', async () => {
      renderApp({ route: '/' });
      await waitForProducts();

      expect(searchBox()).toHaveAttribute(
        'maxlength',
        String(SEARCH_MAX_LENGTH),
      );
    });

    it('AC-19: clamps a URL search longer than 100 characters to its first 100 before the request', async () => {
      const first100 = 'x'.repeat(100);
      renderApp({ route: `/?search=${first100}yz` });
      await waitForProducts();

      expect(productRequests()).toEqual([{ search: first100 }]);
    });

    it("AC-22: passes React Query's abort signal to fetchProducts", async () => {
      vi.mocked(fetchProducts).mockReturnValue(pending());
      const { queryClient } = renderApp({ route: '/' });
      await waitFor(() => expect(fetchProducts).toHaveBeenCalled());

      const signal = abortSignalIn(vi.mocked(fetchProducts).mock.lastCall);
      expect(signal).toBeInstanceOf(AbortSignal);
      expect(signal?.aborted).toBe(false);

      await act(() => queryClient.cancelQueries());

      expect(signal?.aborted).toBe(true);
    });
  });

  describe('states', () => {
    it('AC-7: shows loading skeletons while the first request is pending', async () => {
      vi.mocked(fetchProducts).mockReturnValue(pending());

      renderApp({ route: '/' });

      expect(
        await screen.findByTestId(TestIds.loadingGrid),
      ).toBeInTheDocument();
      expect(within(main()).queryAllByRole('article')).toHaveLength(0);
    });

    it('AC-24: the loading region contains the text "Loading products"', async () => {
      vi.mocked(fetchProducts).mockReturnValue(pending());

      renderApp({ route: '/' });

      await screen.findByTestId(TestIds.loadingGrid);
      const text = screen.getByText('Loading products');
      expect(text.closest('[role="status"]')).not.toBeNull();
      expect(text.closest('[aria-hidden="true"]')).toBeNull();
    });

    it('AC-7: shows the user message with "Try again" on error, and retrying refetches', async () => {
      const user = userEvent.setup();
      vi.mocked(fetchProducts).mockRejectedValueOnce(
        makeApiError(0, 'NETWORK_ERROR'),
      );

      renderApp({ route: '/' });

      const alert = await within(main()).findByRole('alert');
      expect(alert).toHaveTextContent(
        "Can't reach the server. Check your connection and try again.",
      );
      expect(screen.queryByText(RAW_SERVER_MESSAGE)).not.toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Try again' }));

      await waitForProducts();
      expect(fetchProducts).toHaveBeenCalledTimes(2);
      expect(within(main()).queryByRole('alert')).not.toBeInTheDocument();
    });

    it('AC-7: shows "No products found" with "Clear filters", which clears the URL query', async () => {
      const user = userEvent.setup();
      vi.mocked(fetchProducts).mockResolvedValue([]);
      const { router } = renderApp({ route: '/?type=Books&search=zzz' });

      expect(await screen.findByText('No products found')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Clear filters' }));

      expect(currentSearch(router)).toEqual({});
      await waitFor(() => expect(lastProductRequest()).toEqual({}));
      expect(searchBox()).toHaveValue('');
      expect(
        within(typeFilter()).getByRole('button', { name: 'All' }),
      ).toHaveAttribute('aria-pressed', 'true');
    });

    it('AC-7: announces "10 products" in a polite live region', async () => {
      const many = makeProducts(10);
      vi.mocked(fetchProducts).mockResolvedValue(many);

      renderApp({ route: '/' });

      const count = await screen.findByText('10 products');
      expect(count.closest('[aria-live="polite"]')).not.toBeNull();
    });

    it('AC-7: announces "1 product" in the singular', async () => {
      vi.mocked(fetchProducts).mockResolvedValue([tShirt]);

      renderApp({ route: '/' });

      const count = await screen.findByText('1 product');
      expect(count.closest('[aria-live="polite"]')).not.toBeNull();
    });
  });

  describe('wishlist toggle', () => {
    beforeEach(() => {
      // Initial load only; any later refetch stays in flight so the cache shows
      // exactly what the optimistic update / rollback left behind.
      vi.mocked(fetchWishlist)
        .mockResolvedValueOnce([headphones])
        .mockReturnValue(pending());
    });

    async function renderWithOneWishlistItem() {
      const user = userEvent.setup();
      const result = renderApp({ route: '/' });
      await waitForProducts();
      await navWishlistLink('Wishlist, 1 item');
      return { user, ...result };
    }

    it('AC-9: adding presses the toggle and updates the header count before the request resolves', async () => {
      const request = createDeferred<Product>();
      vi.mocked(addToWishlist).mockReturnValue(request.promise);
      const { user } = await renderWithOneWishlistItem();

      await user.click(
        screen.getByRole('button', {
          name: `Add ${goodParts.name} to wishlist`,
        }),
      );

      expect(
        await screen.findByRole('button', {
          name: `Remove ${goodParts.name} from wishlist`,
        }),
      ).toHaveAttribute('aria-pressed', 'true');
      expect(await navWishlistLink('Wishlist, 2 items')).toBeInTheDocument();
      expect(vi.mocked(addToWishlist).mock.lastCall?.[0]).toBe(goodParts.id);

      request.resolve(goodParts);
      await waitFor(() =>
        expect(
          screen.getByRole('button', {
            name: `Remove ${goodParts.name} from wishlist`,
          }),
        ).toHaveAttribute('aria-pressed', 'true'),
      );
    });

    it('AC-9: a 500 on add rolls back and shows the user message in a notification', async () => {
      const request = createDeferred<Product>();
      vi.mocked(addToWishlist).mockReturnValue(request.promise);
      const { user } = await renderWithOneWishlistItem();

      await user.click(
        screen.getByRole('button', {
          name: `Add ${goodParts.name} to wishlist`,
        }),
      );
      await navWishlistLink('Wishlist, 2 items');

      request.reject(makeApiError(500, 'INTERNAL_ERROR'));

      expect(
        await screen.findByRole('button', {
          name: `Add ${goodParts.name} to wishlist`,
        }),
      ).toHaveAttribute('aria-pressed', 'false');
      expect(await navWishlistLink('Wishlist, 1 item')).toBeInTheDocument();
      expect(await screen.findByRole('alert')).toHaveTextContent(GENERIC);
      expect(screen.queryByText(RAW_SERVER_MESSAGE)).not.toBeInTheDocument();
    });

    it('AC-9: a 409 ALREADY_IN_WISHLIST on add keeps it pressed without an error notification', async () => {
      vi.mocked(addToWishlist).mockRejectedValue(
        makeApiError(409, 'ALREADY_IN_WISHLIST'),
      );
      const { user, queryClient } = await renderWithOneWishlistItem();

      await user.click(
        screen.getByRole('button', {
          name: `Add ${goodParts.name} to wishlist`,
        }),
      );
      await waitFor(() => expect(addToWishlist).toHaveBeenCalled());
      await waitFor(() => expect(queryClient.isMutating()).toBe(0));
      await flushAsyncWork();

      expect(
        screen.getByRole('button', {
          name: `Remove ${goodParts.name} from wishlist`,
        }),
      ).toHaveAttribute('aria-pressed', 'true');
      expect(await navWishlistLink('Wishlist, 2 items')).toBeInTheDocument();
      expect(
        screen.queryByText('This product is already in your wishlist.'),
      ).not.toBeInTheDocument();
      expect(screen.queryByText(GENERIC)).not.toBeInTheDocument();
    });

    it('AC-10: removing unpresses the toggle and updates the header count before the request resolves', async () => {
      const request = createDeferred<undefined>();
      vi.mocked(removeFromWishlist).mockReturnValue(request.promise);
      const { user } = await renderWithOneWishlistItem();

      await user.click(
        screen.getByRole('button', {
          name: `Remove ${headphones.name} from wishlist`,
        }),
      );

      expect(
        await screen.findByRole('button', {
          name: `Add ${headphones.name} to wishlist`,
        }),
      ).toHaveAttribute('aria-pressed', 'false');
      expect(await navWishlistLink('Wishlist, 0 items')).toBeInTheDocument();
      expect(vi.mocked(removeFromWishlist).mock.lastCall?.[0]).toBe(
        headphones.id,
      );

      request.resolve(undefined);
      await waitFor(() =>
        expect(
          screen.getByRole('button', {
            name: `Add ${headphones.name} to wishlist`,
          }),
        ).toHaveAttribute('aria-pressed', 'false'),
      );
    });

    it('AC-10: a 500 on remove rolls back and shows the user message in a notification', async () => {
      const request = createDeferred<undefined>();
      vi.mocked(removeFromWishlist).mockReturnValue(request.promise);
      const { user } = await renderWithOneWishlistItem();

      await user.click(
        screen.getByRole('button', {
          name: `Remove ${headphones.name} from wishlist`,
        }),
      );
      await navWishlistLink('Wishlist, 0 items');

      request.reject(makeApiError(500, 'INTERNAL_ERROR'));

      expect(
        await screen.findByRole('button', {
          name: `Remove ${headphones.name} from wishlist`,
        }),
      ).toHaveAttribute('aria-pressed', 'true');
      expect(await navWishlistLink('Wishlist, 1 item')).toBeInTheDocument();
      expect(await screen.findByRole('alert')).toHaveTextContent(GENERIC);
    });

    it('AC-10: a 404 NOT_IN_WISHLIST on remove keeps it unpressed without an error notification', async () => {
      vi.mocked(removeFromWishlist).mockRejectedValue(
        makeApiError(404, 'NOT_IN_WISHLIST'),
      );
      const { user, queryClient } = await renderWithOneWishlistItem();

      await user.click(
        screen.getByRole('button', {
          name: `Remove ${headphones.name} from wishlist`,
        }),
      );
      await waitFor(() => expect(removeFromWishlist).toHaveBeenCalled());
      await waitFor(() => expect(queryClient.isMutating()).toBe(0));
      await flushAsyncWork();

      expect(
        screen.getByRole('button', {
          name: `Add ${headphones.name} to wishlist`,
        }),
      ).toHaveAttribute('aria-pressed', 'false');
      expect(await navWishlistLink('Wishlist, 0 items')).toBeInTheDocument();
      expect(
        screen.queryByText('This product is no longer in your wishlist.'),
      ).not.toBeInTheDocument();
      expect(screen.queryByText(GENERIC)).not.toBeInTheDocument();
    });
  });
});
