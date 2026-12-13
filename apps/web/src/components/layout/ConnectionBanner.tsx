import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { WifiOff, RefreshCw } from 'lucide-react';
import { marketSocket, type WsStatus } from '@/api/ws';

export function useOnline() {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}

export function useWsStatus(): WsStatus {
  const [s, setS] = useState<WsStatus>(marketSocket.status);
  useEffect(() => marketSocket.onStatus(setS), []);
  return s;
}

/** Offline / live-data reconnecting banner shown at the top of the full site. */
export function ConnectionBanner() {
  const { t } = useTranslation();
  const online = useOnline();
  const ws = useWsStatus();
  useEffect(() => {
    if (online) marketSocket.retryNow();
  }, [online]);
  if (!online) {
    return (
      <div role="status" className="flex items-center justify-center gap-2 bg-destructive px-4 py-2 text-sm font-medium text-destructive-foreground">
        <WifiOff className="h-4 w-4" aria-hidden /> {t('common.offline')}
      </div>
    );
  }
  if (ws === 'reconnecting') {
    return (
      <div role="status" className="flex items-center justify-center gap-2 bg-warning px-4 py-2 text-sm font-medium text-warning-foreground">
        <RefreshCw className="h-4 w-4 animate-spin" aria-hidden /> {t('common.reconnecting')}
      </div>
    );
  }
  return null;
}
