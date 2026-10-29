import type { components } from '@/shared/api';

/** Contactos tal como los define el contrato (api/openapi.yaml: Contact). Importes en pesos COP. */
export type ContactFixture = components['schemas']['Contact'];

/** Clientes de ejemplo: nombres comunes en Colombia, sin personas reales. */
export const MOCK_CUSTOMERS = [
  'Laura Gómez', 'Andrés Restrepo', 'Camila Torres', 'Juan David Ospina', 'Valentina Ríos', 'Santiago Mejía',
  'Daniela Cardona', 'Sebastián Álvarez', 'Mariana López', 'Felipe Zapata', 'Isabela Duque', 'Mateo Henao',
  'Sofía Arango', 'Nicolás Giraldo', 'Paula Montoya', 'Tomás Quintero', 'Juliana Vélez', 'Esteban Cano',
  'Luisa Marín', 'Samuel Osorio',
] as const;

const CHANNELS = ['whatsapp', 'instagram', 'messenger', 'webchat'] as const;

export const contactsFixture: ContactFixture[] = Array.from({ length: 40 }, (_, index) => ({
  id: `con_${5000 + index}`,
  fullName: `${MOCK_CUSTOMERS[index % MOCK_CUSTOMERS.length] ?? 'Cliente'}${index >= MOCK_CUSTOMERS.length ? ` ${Math.floor(index / MOCK_CUSTOMERS.length) + 1}` : ''}`,
  phone: `+57300${String(1000000 + index).slice(-7)}`,
  email: index % 5 === 4 ? null : `contacto${index + 1}@ejemplo.co`,
  channel: CHANNELS[index % CHANNELS.length] ?? 'whatsapp',
  tags: index % 3 === 0 ? ['VIP', 'Lead'] : ['Cliente'],
  notes: index % 4 === 0 ? `Nota de seguimiento para el contacto ${index + 1}.` : null,
  totalOrdersCount: index % 6,
  totalSpentCop: (index % 6) * 85000,
  createdAt: new Date(Date.now() - index * 3600000 * 12).toISOString(),
}));
