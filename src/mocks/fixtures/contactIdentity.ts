/**
 * Identidad de los clientes de ejemplo. Contactos y pedidos salen de aquí para que un pedido
 * apunte siempre a un contacto que existe (mismo id, nombre y teléfono).
 */
export const MOCK_CUSTOMERS = [
  'Laura Gómez', 'Andrés Restrepo', 'Camila Torres', 'Juan David Ospina', 'Valentina Ríos', 'Santiago Mejía',
  'Daniela Cardona', 'Sebastián Álvarez', 'Mariana López', 'Felipe Zapata', 'Isabela Duque', 'Mateo Henao',
  'Sofía Arango', 'Nicolás Giraldo', 'Paula Montoya', 'Tomás Quintero', 'Juliana Vélez', 'Esteban Cano',
  'Luisa Marín', 'Samuel Osorio',
] as const;

export const CONTACT_COUNT = 40;

export const contactIdAt = (index: number): string => `con_${5000 + index}`;

export const contactNameAt = (index: number): string =>
  `${MOCK_CUSTOMERS[index % MOCK_CUSTOMERS.length] ?? 'Cliente'}${index >= MOCK_CUSTOMERS.length ? ` ${Math.floor(index / MOCK_CUSTOMERS.length) + 1}` : ''}`;

export const contactPhoneAt = (index: number): string => `+57300${String(1000000 + index).slice(-7)}`;
