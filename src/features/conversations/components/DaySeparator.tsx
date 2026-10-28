import React from 'react';
import { useTranslation, formatDate, formatRelativeTime } from '@/shared/i18n';

interface DaySeparatorProps {
  date: Date;
}

export const DaySeparator: React.FC<DaySeparatorProps> = ({ date }) => {
  const { t } = useTranslation();
  
  // Usar formatRelativeTime para "hoy" y "ayer", o formatDate para el resto
  const label = formatRelativeTime(date);

  return (
    <div className="flex items-center justify-center my-6">
      <div className="h-px bg-[var(--color-border)] flex-1" />
      <span className="mx-4 text-[10px] font-bold text-[var(--color-text-subtle)] uppercase tracking-widest bg-[var(--color-surface-subtle)] px-2 py-1 rounded-md border border-[var(--color-border)]">
        {label}
      </span>
      <div className="h-px bg-[var(--color-border)] flex-1" />
    </div>
  );
};
