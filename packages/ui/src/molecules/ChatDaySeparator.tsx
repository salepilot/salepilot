import React from 'react';

interface ChatDaySeparatorProps {
  /** Día ya formateado («Hoy», «Ayer» o la fecha). */
  label: string;
}

/** Marca de día centrada en una píldora, como en WhatsApp. */
export const ChatDaySeparator: React.FC<ChatDaySeparatorProps> = ({ label }) => (
  <div className="my-4 flex justify-center" role="separator" aria-label={label}>
    <span className="rounded-lg bg-[var(--color-surface)] px-3 py-1 text-[11px] font-semibold text-[var(--color-text-muted)] shadow-sm">
      {label}
    </span>
  </div>
);
