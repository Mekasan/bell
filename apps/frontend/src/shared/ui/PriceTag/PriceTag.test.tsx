import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { PriceTag } from '..';
import { renderWithProviders } from '../../test-utils';

describe('PriceTag', () => {
  it.each([
    [79.99, '$79.99'],
    [1234.5, '$1,234.50'],
    [0, '$0.00'],
    [19, '$19.00'],
  ])('AC-5: formats %d as %s (en-US, USD)', (price, expected) => {
    renderWithProviders(<PriceTag price={price} />);

    expect(screen.getByText(expected)).toBeInTheDocument();
  });
});
