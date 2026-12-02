import React from 'react';
import type { components } from '@salepilot/contract';
import { Icon, type IconName } from './Icon';

type BotSource = components['schemas']['BotSource'];

const SOURCE_TYPE_ICON: Record<BotSource['type'], IconName> = {
  product: 'Package',
  policy: 'ShieldCheck',
};

export interface SourceChipProps {
  source: BotSource;
  className?: string;
}

/** Fuente consultada por el bot o el asistente para responder (producto o política). Es cita, no botón. */
export const SourceChip: React.FC<SourceChipProps> = ({ source, className = '' }) => {
  return (
    <span
      className={`inline-flex min-w-0 max-w-full items-center gap-1 rounded-full border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-text-muted)] ${className}`}
    >
      <Icon name={SOURCE_TYPE_ICON[source.type]} size={12} className="shrink-0 text-[var(--color-primary)]" />
      <span className="truncate">{source.label}</span>
    </span>
  );
};
