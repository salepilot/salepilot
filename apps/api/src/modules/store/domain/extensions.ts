import type { components } from '@salepilot/contract';

/** Una extensión que SalePilot revisó y registró. El negocio solo la enciende o la apaga. */
export interface ExtensionDefinition {
  id: string;
  name: string;
  description: string;
  slot: components['schemas']['StoreExtensionSlot'];
  /** Dirección https de un dominio revisado y agregado a `frame-src` de la CSP de la tienda. */
  src: string;
  /** Alto fijo del marco, en píxeles. */
  height: number;
}

/**
 * Registro de extensiones. Nace vacío: no hay ninguna revisada todavía. Agregar una aquí exige haber revisado al
 * proveedor y su dominio, y sumar el dominio a la CSP de la tienda.
 */
export const EXTENSION_REGISTRY: readonly ExtensionDefinition[] = [];
