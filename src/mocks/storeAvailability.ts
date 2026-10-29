import { http, HttpResponse } from 'msw';
import { db } from './db';
import { getDevState } from './devState';

/**
 * Una tienda que no está publicada (borrador o suspendida) no se puede visitar: todo `/store/*` responde
 * 404 `store_unavailable`. Los ajustes del panel (`/store-settings`) no se ven afectados.
 * `storeVisibleOverride` existe solo para pruebas y para ver la tienda en otra pestaña en desarrollo.
 */
export const storeAvailabilityMiddleware = http.all('/api/v1/store/*', () => {
  if (getDevState().storeVisibleOverride || db.storeSettings.status === 'published') return undefined;
  return HttpResponse.json(
    { code: 'store_unavailable', message: 'Esta tienda aún no está disponible.', requestId: 'req_store_unavailable' },
    { status: 404 },
  );
});
