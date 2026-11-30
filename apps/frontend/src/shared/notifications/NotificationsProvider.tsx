import { useCallback, useRef, useState, type ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import Snackbar, { type SnackbarCloseReason } from '@mui/material/Snackbar';
import {
  NotificationsContext,
  type Notification,
  type Notify,
} from './notifications-context';

const AUTO_HIDE_MS = 6000;

interface QueuedNotification extends Notification {
  id: number;
}

interface NotificationsProviderProps {
  children: ReactNode;
}

/** Shows notifications one at a time, in the order they were raised. */
export function NotificationsProvider({
  children,
}: NotificationsProviderProps) {
  const [queue, setQueue] = useState<QueuedNotification[]>([]);
  const [closing, setClosing] = useState(false);
  const nextId = useRef(0);

  const notify = useCallback<Notify>((notification) => {
    const id = nextId.current++;
    setQueue((items) => [...items, { ...notification, id }]);
  }, []);

  const current = queue[0];

  const handleClose = (_event: unknown, reason?: SnackbarCloseReason) => {
    if (reason === 'clickaway') return;
    setClosing(true);
  };

  // The next notification appears only after the current one has left.
  const handleExited = () => {
    setQueue((items) => items.slice(1));
    setClosing(false);
  };

  return (
    <NotificationsContext.Provider value={notify}>
      {children}
      <Snackbar
        key={current?.id}
        open={current !== undefined && !closing}
        autoHideDuration={AUTO_HIDE_MS}
        onClose={handleClose}
        slotProps={{ transition: { onExited: handleExited } }}
      >
        <Alert
          severity={current?.severity ?? 'info'}
          variant="filled"
          onClose={handleClose}
        >
          {current?.message}
        </Alert>
      </Snackbar>
    </NotificationsContext.Provider>
  );
}
