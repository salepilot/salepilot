import React from 'react';
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { DsLayer } from '../designSystemShowcase.constants';

interface DsBlockProps {
  title: string;
  description?: string;
  /** Capa o capas de Atomic Design a las que pertenece lo que se muestra. */
  layers: readonly DsLayer[];
  className?: string;
  children: React.ReactNode;
}

/** Bloque del catálogo: un título, lo que resuelve y la capa (badge) de lo que muestra. */
export const DsBlock: React.FC<DsBlockProps> = ({ title, description, layers, className = '', children }) => {
  const { t } = useTranslation();

  return (
    <Card className={className}>
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle>{title}</CardTitle>
          {layers.map((layer) => (
            <Badge key={layer} variant="neutral" size="sm">
              {t(`designSystem.layers.${layer}`)}
            </Badge>
          ))}
        </div>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent className="space-y-6">{children}</CardContent>
    </Card>
  );
};

/** Subtítulo de una muestra dentro de un bloque. */
export const DsSample: React.FC<{ title: string; description?: string; children: React.ReactNode }> = ({ title, description, children }) => (
  <div className="space-y-2">
    <div>
      <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{title}</h4>
      {description && <p className="mt-1 text-xs text-[var(--color-text-muted)]">{description}</p>}
    </div>
    {children}
  </div>
);

/** Grupo de bloques con encabezado (p. ej. una etapa del flujo de compra). */
export const DsGroup: React.FC<{ id: string; title: string; description?: string; children: React.ReactNode }> = ({ id, title, description, children }) => (
  <section aria-labelledby={id} className="space-y-4">
    <div>
      <h3 id={id} className="text-lg font-bold text-[var(--color-text)]">{title}</h3>
      {description && <p className="text-sm text-[var(--color-text-muted)]">{description}</p>}
    </div>
    <div className="space-y-6">{children}</div>
  </section>
);
