import type { components } from '@salepilot/contract';

export type Opportunity = components['schemas']['Opportunity'];
export type Intent = Opportunity['intent'];
export type OpportunityStatus = Opportunity['status'];

/** Lo que se sabe de una conversación; el estado comercial sale de aquí y nunca lo calcula el front. */
export interface ConversationFacts {
  handoffReason: string | null;
  /** El último mensaje es del cliente y nadie ha respondido. */
  unreplied: boolean;
  tags: readonly string[];
  /** Textos recientes del cliente (los mensajes caducan a los 90 días). */
  customerTexts: readonly string[];
  /** Ya respondió el bot o el equipo. */
  answered: boolean;
}

export interface LinkedOrder {
  paymentStatus: string;
  orderStatus: string;
  /** Hay un enlace de pago emitido y vigente. */
  hasPaymentLink: boolean;
}

/**
 * PROPUESTA (ajustable): clasificación por palabras clave, sin modelo ni costo. El orden es la prioridad: una queja pesa
 * más que la consulta que la acompaña.
 */
const INTENT_KEYWORDS: ReadonlyArray<{ intent: Exclude<Intent, 'other'>; words: readonly string[] }> = [
  { intent: 'complaint', words: ['queja', 'reclamo', 'molesto', 'molesta', 'danado', 'roto', 'defectuoso', 'devolucion', 'devolver', 'reembolso', 'garantia', 'pesimo'] },
  { intent: 'payment', words: ['pago', 'pagar', 'pague', 'transferencia', 'nequi', 'daviplata', 'tarjeta', 'consignacion', 'contraentrega', 'contra entrega', 'factura'] },
  { intent: 'shipping', words: ['envio', 'envian', 'entrega', 'domicilio', 'despacho', 'guia', 'llega', 'demora', 'transportadora'] },
  { intent: 'catalog', words: ['precio', 'cuanto', 'vale', 'talla', 'color', 'producto', 'catalogo', 'tienen', 'disponible', 'referencia', 'comprar'] },
];

const normalize = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

export const classifyIntent = (facts: Pick<ConversationFacts, 'handoffReason' | 'customerTexts'>): Intent => {
  if (facts.handoffReason === 'complaint') return 'complaint';
  // Palabras completas: «vale» no cuenta dentro de «equivale».
  const text = ` ${normalize(facts.customerTexts.join(' ')).replace(/[^a-z0-9]+/g, ' ')} `;
  return INTENT_KEYWORDS.find((entry) => entry.words.some((word) => text.includes(` ${word} `)))?.intent ?? 'other';
};

const PAID: readonly string[] = ['paid', 'partially_refunded'];
const OWED: readonly string[] = ['pending', 'authorized', 'failed', 'expired'];

export const deriveState = (
  facts: ConversationFacts,
  orders: readonly LinkedOrder[],
  lost: boolean,
): Pick<Opportunity, 'signal' | 'status' | 'nextAction'> => {
  const live = orders.filter((order) => order.orderStatus !== 'cancelled' && order.orderStatus !== 'returned');
  // Ganada solo con un pedido ligado y pagado.
  const won = live.some((order) => PAID.includes(order.paymentStatus));
  const status: OpportunityStatus = won ? 'won' : lost ? 'lost' : facts.answered ? 'active' : 'new';
  const signal = facts.handoffReason ? 'handoff_reason' : facts.unreplied ? 'unreplied' : facts.tags.length > 0 ? 'tag' : 'none';
  const owed = live.filter((order) => OWED.includes(order.paymentStatus));
  const nextAction =
    status === 'won' || status === 'lost'
      ? 'none'
      : owed.some((order) => order.hasPaymentLink)
        ? 'await_payment'
        : owed.length > 0
          ? 'charge'
          : facts.unreplied
            ? 'reply'
            : 'none';
  return { signal, status, nextAction };
};
