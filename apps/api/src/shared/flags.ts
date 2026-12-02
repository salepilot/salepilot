/**
 * Lectura de las banderas del catálogo del Control Plane desde los demás módulos. Un módulo no importa los internos del
 * Control Plane: recibe este puerto (lo conecta `compose.ts`). Una bandera apagada es un interruptor de la plataforma, no
 * un permiso: el acceso por plan sigue decidiéndolo el servidor con los entitlements.
 */
export type FlagKey =
  | 'store.templates.showcase'
  | 'store.templates.services'
  | 'assistant.live'
  | 'bot.simulator.ai'
  | 'bookings.online_payment';

export interface FlagReader {
  /** `true` si la bandera rige para el negocio (excepción del negocio > valor global > valor del catálogo). */
  enabled(key: FlagKey, tenantId: string | null): Promise<boolean>;
}
