import type { FileStorage } from '../../../shared/files/storage.js';
import type { Clock } from './ports.js';

const DAY_MS = 86_400_000;
const DEFAULT_PAGE_SIZE = 500;
/** Solo se tocan los adjuntos entrantes: `{tenantId}/media/…`. Lo demás es de otros módulos. */
const MEDIA_KEY = /^[A-Za-z0-9_-]+\/media\//;
const CURSOR_STATE = 'conversations-expire-media.cursor';

export interface MediaRetentionDeps {
  files: Pick<FileStorage, 'list' | 'remove'>;
  state: { get(name: string): Promise<string | null>; set(name: string, value: string | null): Promise<void> };
  clock: Clock;
  /** Decisión 18: igual que los mensajes (90 días). */
  retentionDays: number;
  /** Archivos que se revisan por corrida; la siguiente continúa donde esta terminó. */
  maxScan: number;
  pageSize?: number;
}

export interface MediaRetentionSummary {
  scanned: number;
  deleted: number;
  kept: number;
  /** `true` si se llegó al final del almacenamiento y la próxima corrida empieza de nuevo. */
  complete: boolean;
}

/**
 * Borra los adjuntos entrantes con más de `retentionDays` días (los mensajes ya caducan por TTL a los 90 días; el archivo no debe
 * sobrevivirles: Ley 1581). Recorre el almacenamiento por páginas con un cursor guardado, así el costo por corrida es acotado.
 * Repetirlo es seguro: borrar un archivo ya borrado no falla.
 */
export const expireInboundMedia = async (deps: MediaRetentionDeps): Promise<MediaRetentionSummary> => {
  const cutoff = deps.clock.now().getTime() - deps.retentionDays * DAY_MS;
  let cursor = (await deps.state.get(CURSOR_STATE)) ?? undefined;
  const summary: MediaRetentionSummary = { scanned: 0, deleted: 0, kept: 0, complete: false };

  while (summary.scanned < deps.maxScan) {
    const page = await deps.files.list('', { ...(cursor === undefined ? {} : { cursor }), limit: deps.pageSize ?? DEFAULT_PAGE_SIZE });
    summary.scanned += page.items.length;
    for (const item of page.items) {
      if (!MEDIA_KEY.test(item.key)) continue;
      if (item.modifiedAt.getTime() < cutoff) {
        await deps.files.remove(item.key);
        summary.deleted += 1;
      } else {
        summary.kept += 1;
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
