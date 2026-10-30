/**
 * Datos del comercio electrónico en Colombia 2025 (Branch, con cifras de la CCCE). El ticket de referencia se
 * calcula con ellos: ventas ÷ transacciones. Los demás valores iniciales son ejemplos que la persona ajusta.
 */
export const ROI_SALES_2025_COP = 145_400_000_000_000;
export const ROI_TRANSACTIONS_2025 = 684_600_000;
const TICKET_ROUNDING_COP = 100;
export const ROI_REFERENCE_TICKET_COP =
  Math.round(ROI_SALES_2025_COP / ROI_TRANSACTIONS_2025 / TICKET_ROUNDING_COP) * TICKET_ROUNDING_COP;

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
