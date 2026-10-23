import { useRealtime } from '../RealtimeContext';

export const RealtimeStatusBanner = () => {
  const { status } = useRealtime();

  if (status === 'connected' || status === 'connecting') {
    return null;
  }

  const isReconnecting = status === 'reconnecting';
  const text = isReconnecting ? 'Reconectando con el servidor en tiempo real…' : 'Sin conexión en tiempo real.';

  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-amber-600 text-white px-4 py-1.5 text-xs font-medium text-center shadow-sm flex items-center justify-center gap-2"
    >
      <span className="inline-block w-2 h-2 rounded-full bg-amber-200 animate-pulse" />
      <span>{text}</span>
    </div>
  );
};
