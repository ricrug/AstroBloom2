import { useEffect, useState } from 'react';
import { subscribeNetworkStatus } from '../platform/bridge';

export function useOnlineStatus() {
  const [status, setStatus] = useState<{
    isOnline: boolean;
    connectionType: string;
  }>({
    isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    connectionType: 'online',
  });

  useEffect(() => {
    return subscribeNetworkStatus((connected, connectionType) => {
      setStatus({ isOnline: connected, connectionType });
    });
  }, []);

  return status;
}
