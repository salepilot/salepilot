import type { Clock, ImageFiles, ImageReferences } from './ports.js';

const HOUR_MS = 3_600_000;
const DEFAULT_PAGE_SIZE = 500;
/** Solo se tocan los archivos que sube el catálogo: `{tenantId}/catalog/…`. Otras carpetas son de otros módulos. */
const CATALOG_KEY = /^([A-Za-z0-9_-]+)\/catalog\//;
const CURSOR_STATE = 'catalog-orphan-images.cursor';

export interface OrphanImageDeps {
  files: ImageFiles;
  references: ImageReferences;
  state: { get(name: string): Promise<string | null>; set(name: string, value: string | null): Promise<void> };
  clock: Clock;
  /** Un archivo sin referencias solo se borra pasado este tiempo: da margen a guardar el formulario. */
  graceHours: number;
  /** Archivos que se revisan por corrida; la siguiente continúa donde esta terminó. */
  maxScan: number;
  /** Archivos por página del recorrido. */
  pageSize?: number;
}

export interface OrphanImageSummary {
  scanned: number;
  deleted: number;
  kept: number;
  /** `true` si se llegó al final del almacenamiento y la próxima corrida empieza de nuevo. */
  complete: boolean;
}

/**
 * Borra las imágenes subidas por el catálogo que ningún producto ni categoría usa (subidas que nunca se guardaron o
 * que se reemplazaron). Recorre el almacenamiento por páginas con un cursor guardado, así el costo por corrida es
 * acotado aunque haya millones de archivos. Es seguro repetirlo: borrar un archivo ya borrado no falla.
 */
export const cleanupOrphanImages = async (deps: OrphanImageDeps): Promise<OrphanImageSummary> => {
  const cutoff = new Date(deps.clock.now().getTime() - deps.graceHours * HOUR_MS);
  let cursor = (await deps.state.get(CURSOR_STATE)) ?? undefined;
  const summary: OrphanImageSummary = { scanned: 0, deleted: 0, kept: 0, complete: false };

  while (summary.scanned < deps.maxScan) {
    const page = await deps.files.list('', { cursor, limit: deps.pageSize ?? DEFAULT_PAGE_SIZE });
    const byTenant = new Map<string, Array<{ key: string; modifiedAt: Date }>>();
    for (const item of page.items) {
      const tenantId = CATALOG_KEY.exec(item.key)?.[1];
      if (tenantId === undefined) {
        continue;
      }
      byTenant.set(tenantId, [...(byTenant.get(tenantId) ?? []), item]);
    }
    summary.scanned += page.items.length;

    for (const [tenantId, items] of byTenant) {
      const referenced = await deps.references.referencedKeys(tenantId, items.map((item) => item.key));
      for (const item of items) {
        if (referenced.has(item.key) || item.modifiedAt.getTime() > cutoff.getTime()) {
          summary.kept += 1;
        } else {
          await deps.files.remove(item.key);
          summary.deleted += 1;
        }
      }
    }

    cursor = page.next ?? undefined;
    if (cursor === undefined) {
      summary.complete = true;
      break;
    }
  }

  await deps.state.set(CURSOR_STATE, cursor ?? null);
  return summary;
};
