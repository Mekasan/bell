import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { App } from './App';
import { fetchStoreName } from './api';
import { fetchProducts } from '../features/catalog/api';
import { fetchWishlist } from '../features/wishlist/api';
import { headphones, products } from '../shared/test-utils';

vi.mock('./api');
vi.mock('../features/catalog/api');
vi.mock('../features/wishlist/api');

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(fetchStoreName).mockResolvedValue('The Tech Library');
  vi.mocked(fetchProducts).mockResolvedValue(products);
  vi.mocked(fetchWishlist).mockResolvedValue([]);
});

describe('App', () => {
  it('AC-4: renders the layout and the catalog with its own providers and router', async () => {
    render(<App />);

    expect(
      await within(screen.getByRole('banner')).findByText('The Tech Library'),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Products' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { level: 2, name: headphones.name }),
    ).toBeInTheDocument();
  });
});
