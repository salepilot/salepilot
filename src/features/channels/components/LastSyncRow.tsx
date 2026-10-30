import React from 'react';
import { Icon } from '@/shared/ui';
import { formatDateTime } from '@/shared/i18n';

interface LastSyncRowProps {
  label: string;
  /** Texto cuando todavía no hay sincronización. */
  emptyLabel: string;
  value?: Date | undefined;
}

/** Fila «Última sincronización» común a canales e integraciones. */
export const LastSyncRow: React.FC<LastSyncRowProps> = ({ label, emptyLabel, value }) => (
  <div className="p-3 bg-[var(--color-surface-subtle)] rounded-xl flex flex-wrap items-center justify-between gap-1 text-xs text-[var(--color-text-muted)] border border-[var(--color-border)]">
    <span className="flex items-center gap-1.5">
      <Icon name="Clock" size={13} className="text-[var(--color-text-subtle)]" />
      <span>{label}</span>
    </span>
    <span className="whitespace-nowrap font-medium text-[var(--color-text)]">{value ? formatDateTime(value) : emptyLabel}</span>
  </div>
);
