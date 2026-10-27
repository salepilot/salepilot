export interface ContactFixture {
  id: string;
  name: string;
  fullName: string;
  email: string;
  phone: string;
  channel: string;
  tags: string[];
  notes: string;
  consent: boolean;
  createdAt: string;
}

export const contactsFixture: ContactFixture[] = Array.from({ length: 40 }, (_, index) => {
  const id = `con_${5000 + index}`;
  const name = `Contacto Prueba ${index + 1}`;
  return {
    id,
    name,
    fullName: name,
    email: `contacto${index + 1}@ejemplo.co`,
    phone: `+57300${String(1000000 + index).slice(-7)}`,
    channel: index % 2 === 0 ? 'whatsapp' : 'instagram',
    tags: index % 3 === 0 ? ['VIP', 'Lead'] : ['Cliente'],
    notes: `Nota de seguimiento para el contacto ${index + 1}.`,
    consent: true,
    createdAt: new Date(Date.now() - index * 3600000 * 12).toISOString(),
  };
});
