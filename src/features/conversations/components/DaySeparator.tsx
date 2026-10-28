import React from 'react';
import { formatRelativeTime } from '@/shared/i18n';

interface DaySeparatorProps {
  date: Date;
}

export const DaySeparator: React.FC<DaySeparatorProps> = ({ date }) => (
  <div className="flex items-center justify-center my-6" role="separator">
    <div className="h-px bg-[var(--color-border)] flex-1" />
    <span className="mx-4 text-[11px] font-bold text-[var(--color-text-muted)] bg-[var(--color-surface-subtle)] px-2 py-1 rounded-md border border-[var(--color-border)]">
      {formatRelativeTime(date)}
    </span>
    <div className="h-px bg-[var(--color-border)] flex-1" />
  </div>
);
