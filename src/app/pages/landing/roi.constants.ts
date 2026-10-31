import { MARKET_2025 } from './metrics.constants';

/**
 * El ticket de referencia se calcula con las cifras de mercado de la sección «Impacto»
 * (ventas ÷ transacciones), para que las dos secciones no puedan contradecirse.
 * Los demás valores iniciales son ejemplos que la persona ajusta.
 */
const TICKET_ROUNDING_COP = 100;
export const ROI_REFERENCE_TICKET_COP =
  Math.round(MARKET_2025.salesCop / MARKET_2025.transactions / TICKET_ROUNDING_COP) * TICKET_ROUNDING_COP;

export const ROI_DEFAULTS = {
  chats: 800,
  ticketCop: ROI_REFERENCE_TICKET_COP,
  closeRatePct: 3,
  improvementPct: 10,
} as const;

export const ROI_LIMITS = {
  chats: { min: 100, max: 5000, step: 100 },
  closeRatePct: { min: 1, max: 20, step: 1 },
  improvementPct: { min: 0, max: 30, step: 5 },
  ticketStepCop: 1000,
} as const;
