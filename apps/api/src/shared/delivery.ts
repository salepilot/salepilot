/**
 * Un canal no pudo entregar un mensaje de salida. `failureCode` es un código estable y apto para el panel
 * (`outside_window`, `undeliverable`, `token_expired`…); nunca lleva el texto ni los datos que devolvió el proveedor.
 */
export class DeliveryError extends Error {
  readonly failureCode: string;

  constructor(failureCode: string) {
    super(`Entrega fallida: ${failureCode}`);
    this.name = 'DeliveryError';
    this.failureCode = failureCode;
  }
}
