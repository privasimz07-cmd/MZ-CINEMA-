import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 left-4 z-50 md:bottom-5 flex items-center gap-2 rounded-lg border border-amber-500/40 bg-zinc-950/95 px-3.5 py-2 text-xs font-medium text-amber-200 shadow-xl backdrop-blur-md"
    >
      <WifiOff className="h-4 w-4 text-amber-400" />
      <span>Mode Offline — Katalog tersimpan tetap dapat diputar.</span>
    </div>
  );
};
