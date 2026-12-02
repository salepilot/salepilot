import type { ComponentType } from 'react';
import type { IconName } from '@salepilot/ui';
import { Badge } from '@salepilot/ui/atoms/Badge';
import type { CatalogEntry } from '@salepilot/ui/catalog';
import { tKey } from '@/shared/i18n';
import type { LabLayer, ShopTier } from '../uilab.constants';

/** Una entrada del Laboratorio: un componente real de `packages/ui` (o del Control Plane) con su muestra. */
export interface LabEntryDef {
  /** `<capa>-<archivo>` en camelCase, p. ej. `atoms-avatar`. La prueba guarda lo compara con los archivos del paquete. */
  id: string;
  /** Nombre del componente tal como se importa (identificador, no texto traducible). */
  name: string;
  layer: LabLayer;
  /** Solo en la tienda: capa de Atomic Design del componente de comercio. */
  tier?: ShopTier;
  icon: IconName;
  Sample: ComponentType;
  /** Otros nombres exportados por el mismo archivo; la búsqueda también los encuentra. */
  also?: string;
}

const entryText = (id: string, field: 'description' | 'usedIn'): string => tKey(`uiLab.entries.${id}.${field}`);

const EntryFrame = ({ def }: { def: LabEntryDef }) => {
  const layerLabel = tKey(`uiLab.layers.${def.layer}`);
  const tierLabel = def.tier ? tKey(`uiLab.layers.${def.tier}`) : null;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
        <Badge variant="primary">{tierLabel ? `${layerLabel} · ${tierLabel}` : layerLabel}</Badge>
        <code className="min-w-0 break-all rounded bg-[var(--color-surface-subtle)] px-2 py-0.5 text-xs text-[var(--color-text)]">{def.name}</code>
      </div>
      <p className="text-sm text-[var(--color-text-muted)]">
        <span className="font-semibold text-[var(--color-text)]">{tKey('uiLab.usedInLabel')}: </span>
        {entryText(def.id, 'usedIn')}
      </p>
      <def.Sample />
    </div>
  );
};

/** Convierte las definiciones en entradas del cascarón: textos del catálogo i18n y el componente real dentro de su marco. */
export const toCatalogEntries = (defs: readonly LabEntryDef[]): CatalogEntry[] =>
  defs.map((def) => ({
    id: def.id,
    label: def.name,
    description: entryText(def.id, 'description'),
    icon: def.icon,
    group: def.layer,
    keywords: `${def.also ?? ''} ${tKey(`uiLab.layers.${def.layer}`)} ${def.tier ? tKey(`uiLab.layers.${def.tier}`) : ''} ${entryText(def.id, 'usedIn')}`,
    Component: () => <EntryFrame def={def} />,
  }));
