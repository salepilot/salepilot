// @ts-nocheck
import type { Contact } from '@/shared/api';

const colombianNames = [
  'Mariana Gómez Valencia', 'Andrés Felipe López', 'Valentina Restrepo Cano', 'Mateo Ramírez Osorio',
  'Camila Henao Correa', 'Santiago Castro Ruiz', 'Daniela Morales Pineda', 'Alejandro Vargas Hoyos',
  'Carolina Betancur Londoño', 'Juan Pablo Arango Vélez', 'Isabella Posada Cardona', 'David Esteban Toro',
  'Luciana Quintero Marín', 'Sebastián Salazar Duque', 'Gabriela Montoya Zapata', 'Nicolás Jaramillo Ángel',
  'Salomé Gil Echeverri', 'Tomás Ceballos Arias', 'Valeria Ocampo Guzmán', 'Samuel Hurtado Ríos',
  'María José Rincón', 'Diego Fernando Caicedo', 'Manuela Bedoya Sánchez', 'Julián Andrés Muñoz',
  'Sara Lucía Parra', 'Esteban Carmona Tabares', 'Paulina Botero Restrepo', 'Felipe Agudelo Maya',
  'Natalia Guzmán Forero', 'Carlos Mario Suárez', 'Laura Camila Ortiz', 'Andrés Mauricio Silva',
  'Tatiana Beltrán Polo', 'Jorge Eliecer Ospina', 'Lina Marcela Tascón', 'Cristian Camilo Barrientos',
  'Angie Paola Carvajal', 'Víctor Hugo Chaverra', 'Vanessa Alarcón Méndez', 'Hernán Darío Cadavid',
];

const cities = [
  'Medellín', 'Bogotá', 'Cali', 'Barranquilla', 'Bucaramanga',
  'Pereira', 'Manizales', 'Cartagena', 'Santa Marta', 'Ibagué'
];

const tagPool = ['VIP', 'Mayorista', 'Nuevo', 'Reclamación', 'Interesado', 'Frecuente', 'Convenio'];

export const mockContacts: Contact[] = colombianNames.map((name, index) => {
  const id = `contact-${index + 1}`;
  const city = cities[index % cities.length]!;
  const emailName = name.toLowerCase().replace(/[^a-z0-9]/g, '.');
  const tags = [tagPool[index % tagPool.length]!];
  if (index % 3 === 0) tags.push(tagPool[(index + 2) % tagPool.length]!);

  const phoneNum = 3000000000 + index * 1234567;
  const daysAgo = index % 30;
  const lastContactDate = new Date(Date.now() - daysAgo * 24 * 3600 * 1000).toISOString();
  const createdDate = new Date(Date.now() - (daysAgo + 45) * 24 * 3600 * 1000).toISOString();

  return {
    id,
    name,
    phone: `+57 ${phoneNum.toString().slice(0, 3)} ${phoneNum.toString().slice(3, 6)} ${phoneNum.toString().slice(6, 10)}`,
    email: `${emailName}@gmail.com`,
    city,
    tags,
    channel: index % 2 === 0 ? 'whatsapp' : (index % 3 === 0 ? 'instagram' : 'web_chat'),
    totalOrders: (index % 7) + 1,
    totalSpent: ((index % 7) + 1) * 145000 + 49000,
    lastContactAt: lastContactDate,
    createdAt: createdDate,
    notes: index % 4 === 0 ? `Cliente preferencial de la tienda física en ${city}.` : undefined,
  };
});
