import React from 'react';
import { Check, CheckCheck, AlertCircle } from 'lucide-react';
import { type MessageViewModel } from '../api/mappers';

interface DeliveryStatusProps {
  status: MessageViewModel['status'];
  onRetry?: () => void;
}

export const DeliveryStatus: React.FC<DeliveryStatusProps> = ({ status, onRetry }) => {
  if (!status || status === 'sending') return null;

  if (status === 'failed') {
    return (
      <button 
        onClick={(e) => { e.stopPropagation(); onRetry?.(); }}
        className="flex items-center gap-1 text-[var(--color-danger)] hover:underline active:scale-95 transition-transform"
      >
        <AlertCircle size={12} />
        <span className="text-[9px] font-bold uppercase">Reintentar</span>
      </button>
    );
  }

  if (status === 'read') {
    return <CheckCheck size={12} className="text-[var(--color-primary)]" />;
  }

  if (status === 'delivered') {
    return <CheckCheck size={12} className="text-[var(--color-text-subtle)]" />;
  }

  return <Check size={12} className="text-[var(--color-text-subtle)]" />;
};
