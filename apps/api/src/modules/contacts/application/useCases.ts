import { contactExists, notFound, validationFailed } from '../../../shared/errors.js';
import { newId } from '../../../shared/ids.js';
import { CONTACT_LIMITS, validateContactEdit, validateNewContact } from '../domain/rules.js';
import type { ContactRecord, ContactView } from '../domain/types.js';
import type { Clock, ContactStore, ConversationAnonymizer, FindOrCreateInput, OrderAnonymizer, WriteGate } from './ports.js';

export interface ContactDeps {
  contacts: ContactStore;
  orders: OrderAnonymizer;
  conversations: ConversationAnonymizer;
  /** Reservas y lista de espera guardan copias de los datos del contacto. */
  bookings: OrderAnonymizer;
  gate: WriteGate;
  clock: Clock;
}

export const toContactView = (contact: ContactRecord): ContactView => ({
  id: contact.id,
  fullName: contact.fullName,
  phone: contact.phone,
  email: contact.email,
  channel: contact.channel,
  tags: contact.tags,
  notes: contact.notes,
  totalOrdersCount: contact.totalOrdersCount,
  totalSpentCop: contact.totalSpentCop,
  createdAt: contact.createdAt.toISOString(),
});

export const listContacts = async (
  deps: ContactDeps,
  tenantId: string,
  query: { q?: string | undefined; cursor?: string | undefined; limit?: number | undefined },
): Promise<{ items: ContactView[]; nextCursor: string | null }> => {
  const limit = Math.min(Math.max(query.limit ?? CONTACT_LIMITS.pageSize, 1), CONTACT_LIMITS.maxPageSize);
  const text = (query.q ?? '').slice(0, CONTACT_LIMITS.searchMax).trim();
  const page = await deps.contacts.list(tenantId, {
    limit,
    ...(text ? { text } : {}),
    ...(query.cursor ? { cursor: query.cursor } : {}),
  });
  return { items: page.items.map(toContactView), nextCursor: page.next };
};

export const getContact = async (deps: ContactDeps, tenantId: string, id: string): Promise<ContactView> => {
  const contact = await deps.contacts.findById(tenantId, id);
  if (!contact) throw notFound();
  return toContactView(contact);
};

const newRecord = (tenantId: string, input: FindOrCreateInput, now: Date): ContactRecord => ({
  id: newId('con'),
  tenantId,
  fullName: input.fullName.trim(),
  phone: input.phone.trim(),
  email: input.email?.trim() || null,
  channel: input.channel,
  tags: [],
  notes: null,
  totalOrdersCount: 0,
  totalSpentCop: 0,
  createdAt: now,
  erasedAt: null,
});

/**
 * Contacto de una importación ya validada. `false` si el teléfono ya existía: repetir la importación no duplica ni cambia
 * nada. Quién declaró la autorización queda en el trabajo de importación.
 */
export const importContact = async (
  deps: Pick<ContactDeps, 'contacts' | 'clock'>,
  tenantId: string,
  input: FindOrCreateInput & { tags: string[]; notes: string | null },
): Promise<boolean> => {
  const record = { ...newRecord(tenantId, input, deps.clock.now()), tags: input.tags, notes: input.notes };
  return (await deps.contacts.insert(record)) === 'created';
};

export const createContact = async (
  deps: ContactDeps,
  tenantId: string,
  input: { fullName: string; phone: string; email?: string | null | undefined; channel?: FindOrCreateInput['channel'] | undefined },
): Promise<ContactView> => {
  await deps.gate.requireWritable(tenantId);
  const problems = validateNewContact(input);
  if (problems.length > 0) throw validationFailed(problems);

  const record = newRecord(tenantId, { fullName: input.fullName, phone: input.phone, email: input.email ?? null, channel: input.channel ?? 'whatsapp' }, deps.clock.now());
  if ((await deps.contacts.insert(record)) === 'exists') {
    const existing = await deps.contacts.findByPhone(tenantId, record.phone);
    throw contactExists(existing?.id ?? '');
  }
  return toContactView(record);
};

export const updateContact = async (
  deps: ContactDeps,
  tenantId: string,
  id: string,
  input: { tags?: string[] | undefined; notes?: string | null | undefined },
): Promise<ContactView> => {
  await deps.gate.requireWritable(tenantId);
  const problems = validateContactEdit(input);
  if (problems.length > 0) throw validationFailed(problems);
  const updated = await deps.contacts.update(tenantId, id, {
    ...(input.tags !== undefined ? { tags: input.tags.map((tag) => tag.trim()) } : {}),
    ...(input.notes !== undefined ? { notes: input.notes } : {}),
  });
  if (!updated) throw notFound();
  return toContactView(updated);
};

/**
 * Ley 1581: borra los datos personales del contacto y de la copia que guardan sus pedidos. Los montos y las fechas de los
 * pedidos se conservan; qué más se conserva lo define la gente con asesoría legal (decisiones 5C).
 */
export const eraseContactData = async (deps: ContactDeps, tenantId: string, id: string): Promise<void> => {
  await deps.gate.requireWritable(tenantId);
  if (!(await deps.contacts.findById(tenantId, id))) throw notFound();
  // El contacto se marca al final: si algo falla a mitad de camino, repetir la solicitud completa lo que faltó.
  await deps.orders.anonymizeContact(tenantId, id);
  await deps.conversations.anonymizeContact(tenantId, id);
  await deps.bookings.anonymizeContact(tenantId, id);
  if (!(await deps.contacts.erase(tenantId, id, deps.clock.now()))) throw notFound();
};

/**
 * Contacto de una compra o de un mensaje: se busca por teléfono; si no existe se crea. A quien ya existe no se le cambia
 * nada: quien compra sin cuenta no demuestra que el teléfono sea suyo. Dos compras a la vez terminan en el mismo contacto.
 */
export const findOrCreateContact = async (
  deps: Pick<ContactDeps, 'contacts' | 'clock'>,
  tenantId: string,
  input: FindOrCreateInput,
): Promise<{ id: string; fullName: string; phone: string }> => {
  const existing = await deps.contacts.findByPhone(tenantId, input.phone);
  if (existing) {
    return { id: existing.id, fullName: existing.fullName, phone: existing.phone };
  }
  let resolved: string | null = null;
  if (input.resolveName) {
    try {
      resolved = (await input.resolveName())?.trim() || null;
    } catch {
      resolved = null;
    }
  }
  const record = newRecord(tenantId, resolved === null ? input : { ...input, fullName: resolved }, deps.clock.now());
  if ((await deps.contacts.insert(record)) === 'created') return { id: record.id, fullName: record.fullName, phone: record.phone };
  const raced = await deps.contacts.findByPhone(tenantId, input.phone);
  if (!raced) throw notFound();
  return { id: raced.id, fullName: raced.fullName, phone: raced.phone };
};
