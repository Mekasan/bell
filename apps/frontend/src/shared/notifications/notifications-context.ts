import { createContext, useContext } from 'react';
import type { AlertColor } from '@mui/material/Alert';

export interface Notification {
  message: string;
  severity: AlertColor;
}

export type Notify = (notification: Notification) => void;

export const NotificationsContext = createContext<Notify | null>(null);

export function useNotify(): Notify {
  const notify = useContext(NotificationsContext);
  if (!notify) {
    throw new Error('useNotify must be used inside NotificationsProvider');
  }
  return notify;
}
