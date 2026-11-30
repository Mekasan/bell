import { describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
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

function NotifyTwiceButton() {
  const notify = useNotify();
  return (
    <button
      type="button"
      onClick={() => {
        notify({ message: 'First notification', severity: 'error' });
        notify({ message: 'Second notification', severity: 'info' });
      }}
    >
      Notify twice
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

  it('AC-27: shows two notifications one after another, the second after the first is dismissed', async () => {
    const user = userEvent.setup();
    renderWithProviders(<NotifyTwiceButton />);

    await user.click(screen.getByRole('button', { name: 'Notify twice' }));

    const first = await screen.findByRole('alert');
    expect(first).toHaveTextContent('First notification');
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(screen.queryByText('Second notification')).not.toBeInTheDocument();

    await user.click(within(first).getByRole('button', { name: 'Close' }));

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Second notification',
      ),
    );
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(screen.queryByText('First notification')).not.toBeInTheDocument();
  });
});
