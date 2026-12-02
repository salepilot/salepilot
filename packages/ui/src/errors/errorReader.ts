/**
 * Los componentes compartidos muestran errores de la API sin conocer su cliente: cada app registra cómo leer el estado HTTP y
 * el `requestId` de un error (`setUiErrorReader`). Sin lector registrado, ningún error se reconoce como de la API.
 */
export interface UiErrorReader {
  status(error: unknown): number | undefined;
  requestId(error: unknown): string | undefined;
}

let reader: UiErrorReader = { status: () => undefined, requestId: () => undefined };

export const setUiErrorReader = (next: UiErrorReader): void => {
  reader = next;
};

export const readErrorStatus = (error: unknown): number | undefined => reader.status(error);
export const readErrorRequestId = (error: unknown): string | undefined => reader.requestId(error);
