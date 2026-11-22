import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Badge, Icon } from '@salepilot/ui';
import { t } from '@/shared/i18n';
import type { CatalogEntry } from '../lib/catalog.types';
import { WIDTH_FREE, type BenchWidth } from '../lib/uiLab.constants';

const LAYER_LABELS = {
  atom: t('uiLab.layers.atom'),
  molecule: t('uiLab.layers.molecule'),
  organism: t('uiLab.layers.organism'),
} as const;

/** Mide si el contenido de la muestra desborda su marco al ancho elegido (sin `ResizeObserver`, p. ej. en pruebas, no mide). */
const useOverflow = (width: BenchWidth | typeof WIDTH_FREE, disabled: boolean): { ref: React.RefObject<HTMLDivElement | null>; overflows: boolean } => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [overflows, setOverflows] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (element === null || typeof ResizeObserver === 'undefined') return undefined;
    const measure = (): void => setOverflows(element.scrollWidth > element.clientWidth + 1);
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    return () => observer.disconnect();
  }, [width, disabled]);
  return { ref, overflows };
};

export interface EntryCardProps {
  entry: CatalogEntry;
  width: BenchWidth | typeof WIDTH_FREE;
  disabled: boolean;
}

/**
 * Ficha de un componente de @salepilot/ui: nombre, capa de Atomic Design, descripción y el componente real con sus
 * variantes dentro de un marco con el ancho del banco de pruebas. El marco desplaza en horizontal si el ancho
 * pedido supera la ventana; el indicador dice si el contenido cabe o desborda a ese ancho.
 */
export const EntryCard = ({ entry, width, disabled }: EntryCardProps) => {
  const { ref, overflows } = useOverflow(width, disabled);
  const frameStyle: CSSProperties = width === WIDTH_FREE ? {} : { width: `${width}px` };
  const titleId = `ui-lab-${entry.id}`;
  return (
    <section id={entry.id} aria-labelledby={titleId} className="flex min-w-0 flex-col gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h2 id={titleId} className="font-mono text-base font-semibold">
            {entry.name}
          </h2>
          <Badge variant="neutral" size="sm">
            <span className="sr-only">{t('uiLab.layerLabel')}: </span>
            {LAYER_LABELS[entry.layer]}
          </Badge>
        </div>
        {width !== WIDTH_FREE ? (
          <Badge variant={overflows ? 'danger' : 'success'} size="sm">
            <Icon name={overflows ? 'CircleAlert' : 'CircleCheck'} size="xs" />
            {overflows ? t('uiLab.bench.overflows') : t('uiLab.bench.fits')}
          </Badge>
        ) : null}
      </div>
      <p className="text-sm text-[var(--color-text-muted)]">{entry.description}</p>
      <div className="overflow-x-auto rounded-xl border border-dashed border-[var(--color-border-strong)] p-3">
        <div ref={ref} style={frameStyle} className={width === WIDTH_FREE ? 'min-w-0 w-full' : 'shrink-0'}>
          {entry.render({ disabled })}
        </div>
      </div>
    </section>
  );
};
