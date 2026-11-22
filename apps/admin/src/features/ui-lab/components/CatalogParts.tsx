import type { ReactNode } from 'react';
import { t } from '@/shared/i18n';

/** Grupo de variantes con su título (nombre de la propiedad, identificador de código) y una fila que parte en líneas. */
export const VariantGroup = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="flex min-w-0 flex-col gap-2">
    <p className="font-mono text-xs text-[var(--color-text-muted)]">{title}</p>
    <div className="flex min-w-0 flex-wrap items-start gap-3">{children}</div>
  </div>
);

/** Rótulo de un valor de variante (identificador de código) bajo su muestra. */
export const Sample = ({ name, children, className = '' }: { name: string; children: ReactNode; className?: string }) => (
  <div className={`flex min-w-0 flex-col gap-1 ${className}`}>
    {children}
    <span className="font-mono text-[11px] text-[var(--color-text-subtle)]">{name}</span>
  </div>
);

export const sampleOption = (n: number): string => t('uiLab.sample.option', { n });
export const sampleRow = (n: number): string => t('uiLab.sample.row', { n });
export const sampleColumn = (n: number): string => t('uiLab.sample.column', { n });
