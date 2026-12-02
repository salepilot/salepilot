import type { ReactNode } from 'react';
import { Icon, type IconName } from '@salepilot/ui';

export type PillTone = 'success' | 'info' | 'warning' | 'danger' | 'neutral';

const TONES: Record<PillTone, string> = {
  success: 'bg-[var(--color-success-bg)] text-[var(--color-success-text)]',
  info: 'bg-[var(--color-info-bg)] text-[var(--color-info-text)]',
  warning: 'bg-[var(--color-warning-bg)] text-[var(--color-warning-text)]',
  danger: 'bg-[var(--color-danger-bg)] text-[var(--color-danger-text)]',
  neutral: 'bg-[var(--color-surface-hover)] text-[var(--color-text-muted)]',
};

/** Estado con icono y texto (nunca solo color): una señal, un significado. */
export const Pill = ({ tone, icon, children }: { tone: PillTone; icon: IconName; children: ReactNode }) => (
  <span className={`inline-flex max-w-full shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${TONES[tone]}`}>
    <Icon name={icon} size="xs" />
    <span className="min-w-0 break-words">{children}</span>
  </span>
);
