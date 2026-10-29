import type { components } from '@/shared/api';
import { CONTACT_COUNT, contactIdAt, contactNameAt, contactPhoneAt, MOCK_CUSTOMERS } from './contactIdentity';
import { ordersFixture } from './orders';

export { MOCK_CUSTOMERS };

/** Contactos tal como los define el contrato (api/openapi.yaml: Contact). Importes en pesos COP. */
export type ContactFixture = components['schemas']['Contact'];

const CHANNELS = ['whatsapp', 'instagram', 'messenger', 'webchat'] as const;

export const contactsFixture: ContactFixture[] = Array.from({ length: CONTACT_COUNT }, (_, index) => {
  const id = contactIdAt(index);
  // Compras de esta persona entre los pedidos del panel (sin los cancelados).
  const own = ordersFixture.filter((order) => order.contactId === id && order.orderStatus !== 'cancelled');
  return {
    id,
    fullName: contactNameAt(index),
    phone: contactPhoneAt(index),
    email: index % 5 === 4 ? null : `contacto${index + 1}@ejemplo.co`,
    channel: CHANNELS[index % CHANNELS.length] ?? 'whatsapp',
    tags: index % 3 === 0 ? ['VIP', 'Lead'] : ['Cliente'],
    notes: index % 4 === 0 ? `Nota de seguimiento para el contacto ${index + 1}.` : null,
    totalOrdersCount: own.length,
    totalSpentCop: own.reduce((total, order) => total + order.totalCop, 0),
    createdAt: new Date(Date.now() - index * 3600000 * 12).toISOString(),
  };
});
