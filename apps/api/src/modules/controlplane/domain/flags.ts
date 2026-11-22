/**
 * Banderas de la plataforma. PROPUESTA (ajustable): el catálogo vive aquí (una clave que no está en él se rechaza con
 * 404); el valor guardado y las excepciones viven en `cp_flags`. Registrado en `docs/backend/decisiones.md`, «Flags,
 * Usuarios, Auditoría y Sandbox del Control Plane».
 */
export interface FlagDefinition {
  key: string;
  description: string;
  /** Valor mientras nadie lo ha cambiado (versión 0). */
  enabled: boolean;
}

export const FLAG_CATALOG: readonly FlagDefinition[] = [
  { key: 'store.templates.showcase', description: 'Plantilla «showcase» de la tienda.', enabled: true },
  { key: 'store.templates.services', description: 'Plantilla «services» de la tienda.', enabled: true },
  { key: 'store.assistant', description: 'Asistente de compras en la tienda.', enabled: true },
  { key: 'bot.simulator.ai', description: 'Simulador del bot con respuestas generadas por IA.', enabled: true },
  { key: 'bookings.waitlist', description: 'Lista de espera en las reservas.', enabled: false },
  { key: 'payments.in_chat', description: 'Cobro dentro de la conversación.', enabled: false },
  { key: 'analytics.export', description: 'Exportación de las analíticas.', enabled: true },
  { key: 'channels.instagram', description: 'Canal de Instagram.', enabled: false },
];

export const FLAG_POLICY = {
  maxOverrides: 200,
  reasonMinLength: 10,
  reasonMaxLength: 500,
} as const;

export interface FlagOverride {
  scope: { kind: 'tenant' | 'segment'; id: string };
  enabled: boolean;
}

/** Estado guardado de una bandera (solo existe una vez que alguien la cambió). */
export interface FlagRecord {
  key: string;
  enabled: boolean;
  overrides: FlagOverride[];
  version: number;
  updatedAt: Date;
}

export const findFlagDefinition = (key: string): FlagDefinition | undefined => FLAG_CATALOG.find((flag) => flag.key === key);
