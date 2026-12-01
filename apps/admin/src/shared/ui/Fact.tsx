import type { ReactNode } from 'react';

/** Par etiqueta-valor de una ficha (`dl`). El valor rompe en varias líneas: nunca desborda a 360 px. */
export const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="min-w-0">
    <dt className="text-xs text-[var(--color-text-muted)]">{label}</dt>
    <dd className="break-words text-sm font-medium text-[var(--color-text)]">{children}</dd>
  </div>
);
