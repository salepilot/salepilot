import type { ReactNode } from 'react';

/** Bloque de una muestra del laboratorio: tarjeta con su título (`h3`, el `h2` es el de la sección activa). */
export const LabBlock = ({ id, title, children }: { id: string; title: string; children: ReactNode }) => (
  <section aria-labelledby={id} className="flex flex-col gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-5">
    <h3 id={id} className="text-base font-semibold">
      {title}
    </h3>
    {children}
  </section>
);
