import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { Product } from '@catalog/shared';
import { ErrorBoundary } from './ErrorBoundary';
import { fetchStoreName } from './api';
import { fetchProducts } from '../features/catalog/api';
import { fetchWishlist } from '../features/wishlist/api';
import { renderApp } from '../shared/test-utils';

vi.mock('./api');
vi.mock('../features/catalog/api');
vi.mock('../features/wishlist/api');

function Thrower(): never {
  throw new Error('Render failure');
}

/** A product whose name cannot be read: rendering it throws inside the page. */
const unrenderableProduct: Product = {
  id: 99,
  get name(): string {
    throw new Error('Render failure');
  },
  type: 'Books',
  price: 10,
  image: 'https://images.example.com/broken.jpg',
};

beforeEach(() => {
  vi.resetAllMocks();
  // React reports caught render errors through console.error; keep the output clean.
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.mocked(fetchStoreName).mockResolvedValue('The Tech Library');
  vi.mocked(fetchWishlist).mockResolvedValue([]);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('ErrorBoundary', () => {
  it('AC-15: renders its children when nothing throws', () => {
    render(
      <ErrorBoundary>
        <p>Healthy content</p>
      </ErrorBoundary>,
    );

    expect(screen.getByText('Healthy content')).toBeInTheDocument();
  });

  it('AC-15, AC-24: replaces a throwing subtree with a "Something went wrong" h1 and a Reload button', () => {
    render(
      <ErrorBoundary>
        <Thrower />
      </ErrorBoundary>,
    );

    expect(
      screen.getByRole('heading', { level: 1, name: 'Something went wrong' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument();
  });

  it('AC-15, AC-24: catches a render error inside a routed page instead of leaving a blank screen', async () => {
    vi.mocked(fetchProducts).mockResolvedValue([unrenderableProduct]);

    renderApp({ route: '/' });

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Something went wrong',
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument();
  });

  it('AC-24: the fallback title of a crashed page is the only h1', async () => {
    vi.mocked(fetchProducts).mockResolvedValue([unrenderableProduct]);

    renderApp({ route: '/' });

    await screen.findByRole('button', { name: 'Reload' });
    const headings = screen.getAllByRole('heading', { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0]).toHaveTextContent('Something went wrong');
  });
});
