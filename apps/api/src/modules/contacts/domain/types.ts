import type { components } from '@salepilot/contract';

export type ContactView = components['schemas']['Contact'];
export type ContactChannel = 'whatsapp' | 'instagram' | 'messenger' | 'webchat';

/**
 * Contacto de un negocio. El teléfono (E.164) es único por negocio. `totalOrdersCount` y `totalSpentCop` son datos
 * derivados de los pedidos (decisiones 5C): solo el servidor los escribe, recalculando, nunca incrementando.
 */
export interface ContactRecord {
  id: string;
  tenantId: string;
  fullName: string;
  phone: string;
  email: string | null;
  channel: ContactChannel;
  tags: string[];
  notes: string | null;
  totalOrdersCount: number;
  totalSpentCop: number;
  createdAt: Date;
  /** Fecha de la supresión de datos personales (Ley 1581); un contacto suprimido ya no tiene datos de la persona. */
  erasedAt: Date | null;
}
