import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { WishlistToggleButton } from '..';
import { renderWithProviders } from '../../test-utils';

describe('WishlistToggleButton', () => {
  it('AC-8: is named "Add {name} to wishlist" and not pressed when the product is not in the wishlist', () => {
    renderWithProviders(
      <WishlistToggleButton
        productName="Clean Code"
        inWishlist={false}
        onToggle={vi.fn()}
      />,
    );

    const button = screen.getByRole('button', {
      name: 'Add Clean Code to wishlist',
    });
    expect(button).toHaveAttribute('aria-pressed', 'false');
  });

  it('AC-8: is named "Remove {name} from wishlist" and pressed when the product is in the wishlist', () => {
    renderWithProviders(
      <WishlistToggleButton
        productName="Clean Code"
        inWishlist
        onToggle={vi.fn()}
      />,
    );

    const button = screen.getByRole('button', {
      name: 'Remove Clean Code from wishlist',
    });
    expect(button).toHaveAttribute('aria-pressed', 'true');
  });

  it('AC-8: shows a tooltip with the same text on hover', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <WishlistToggleButton
        productName="Clean Code"
        inWishlist={false}
        onToggle={vi.fn()}
      />,
    );

    await user.hover(
      screen.getByRole('button', { name: 'Add Clean Code to wishlist' }),
    );

    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      'Add Clean Code to wishlist',
    );
  });

  it('AC-8: calls onToggle once on click', async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    renderWithProviders(
      <WishlistToggleButton
        productName="Clean Code"
        inWishlist={false}
        onToggle={onToggle}
      />,
    );

    await user.click(
      screen.getByRole('button', { name: 'Add Clean Code to wishlist' }),
    );

    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('AC-8: is reachable with Tab and calls onToggle on Enter and on Space', async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    renderWithProviders(
      <WishlistToggleButton
        productName="Clean Code"
        inWishlist
        onToggle={onToggle}
      />,
    );

    await user.tab();
    expect(
      screen.getByRole('button', { name: 'Remove Clean Code from wishlist' }),
    ).toHaveFocus();

    await user.keyboard('{Enter}');
    expect(onToggle).toHaveBeenCalledTimes(1);

    await user.keyboard(' ');
    expect(onToggle).toHaveBeenCalledTimes(2);
  });
});
