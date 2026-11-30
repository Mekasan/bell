import { describe, expect, it } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { ProductCard } from '..';
import { headphones, renderWithProviders } from '../../test-utils';

describe('ProductCard', () => {
  it('AC-5: renders the product as an article with its name as h2, type, price and image', () => {
    renderWithProviders(<ProductCard product={headphones} />);

    const card = screen.getByRole('article');
    expect(
      within(card).getByRole('heading', { level: 2, name: headphones.name }),
    ).toBeInTheDocument();
    expect(within(card).getByText('Electronics')).toBeInTheDocument();
    expect(within(card).getByText('$79.99')).toBeInTheDocument();

    const image = within(card).getByRole('img', { name: headphones.name });
    expect(image).toHaveAttribute('src', headphones.image);
    expect(image).toHaveAttribute('loading', 'lazy');
  });

  it('AC-5: renders the action slot inside the card', () => {
    renderWithProviders(
      <ProductCard
        product={headphones}
        action={<button type="button">Card action</button>}
      />,
    );

    expect(
      within(screen.getByRole('article')).getByRole('button', {
        name: 'Card action',
      }),
    ).toBeInTheDocument();
  });

  it('AC-27: replaces an image that fails to load with a placeholder labelled with the product name', () => {
    renderWithProviders(<ProductCard product={headphones} />);
    const card = screen.getByRole('article');

    fireEvent.error(within(card).getByRole('img', { name: headphones.name }));

    const images = within(card).getAllByRole('img', { name: headphones.name });
    expect(images).toHaveLength(1);
    expect(images[0]).not.toHaveAttribute('src', headphones.image);
    expect(card.querySelector(`[src="${headphones.image}"]`)).toBeNull();
    expect(
      within(card).getByRole('heading', { level: 2, name: headphones.name }),
    ).toBeInTheDocument();
  });
});
