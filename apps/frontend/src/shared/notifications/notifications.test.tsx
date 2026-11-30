import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useNotify } from '.';
import { renderWithProviders } from '../test-utils';

function NotifyButton() {
  const notify = useNotify();
  return (
    <button
      type="button"
      onClick={() =>
        notify({ message: 'Could not save your change.', severity: 'error' })
      }
    >
      Notify
    </button>
  );
}

describe('NotificationsProvider / useNotify', () => {
  it('AC-9: shows the notified message in an alert', async () => {
    const user = userEvent.setup();
    renderWithProviders(<NotifyButton />);

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Notify' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not save your change.',
    );
  });
});
