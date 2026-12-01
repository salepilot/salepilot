/**
 * Catálogo cerrado de banderas. PROPUESTA (ajustable): una clave que no está aquí se rechaza con 404, así nadie
 * crea banderas por accidente ni por escritura maliciosa. El valor inicial es el que rige mientras nadie la cambie.
 */
export interface FlagDefinition {
  key: string;
  description: string;
  defaultEnabled: boolean;
}

export const FLAG_CATALOG: readonly FlagDefinition[] = [
  { key: 'store.templates.showcase', description: 'Plantilla «Vitrina» de la tienda pública.', defaultEnabled: true },
  { key: 'store.templates.services', description: 'Plantilla «Servicios» de la tienda pública.', defaultEnabled: true },
  { key: 'assistant.live', description: 'Asesor de la tienda con respuestas en vivo.', defaultEnabled: true },
  { key: 'bot.simulator.ai', description: 'Simulador del bot con inteligencia artificial.', defaultEnabled: true },
  { key: 'bookings.online_payment', description: 'Cobro en línea y depósito de las reservas (aún no disponible).', defaultEnabled: false },
];

export const FLAG_POLICY = {
  maxOverrides: 200,
  /** Segmentos que reconoce el servidor. PROPUESTA (ajustable). */
  segments: ['beta', 'internal', 'enterprise'],
} as const;

export interface FlagOverride {
  scope: { kind: 'tenant' | 'segment'; id: string };
  enabled: boolean;
}

export interface FlagRecord {
  key: string;
  enabled: boolean;
  overrides: FlagOverride[];
  /** Para `If-Match`. 1 mientras nadie la cambió. */
  version: number;
  updatedAt: Date | null;
}

export const findFlag = (key: string): FlagDefinition | undefined => FLAG_CATALOG.find((flag) => flag.key === key);
