import { z } from 'zod';
import type { CsvValue } from '../domain/csv.js';
import type { RowIssue } from '../domain/types.js';
import type { EntityTransfer, ImportRecord } from './ports.js';

const HEADERS = ['full_name', 'phone', 'email', 'channel', 'tags', 'notes'] as const;
const CHANNELS = ['whatsapp', 'instagram', 'messenger', 'webchat'] as const;
const E164 = /^\+[1-9]\d{7,14}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const contactSchema = z.object({
  fullName: z.string(),
  phone: z.string(),
  email: z.string().nullable(),
  channel: z.enum(CHANNELS),
  tags: z.array(z.string()),
  notes: z.string().nullable(),
});
export type ImportedContact = z.infer<typeof contactSchema>;

export interface ContactTransferPort {
  /** Cuáles de estos teléfonos ya son de un contacto del negocio. */
  existingPhones(tenantId: string, phones: readonly string[]): Promise<ReadonlySet<string>>;
  /** `false` si el teléfono ya existía. */
  create(tenantId: string, contact: ImportedContact): Promise<boolean>;
  all(tenantId: string, filters: { text?: string }): AsyncIterable<ImportedContact>;
}

/** Contactos: nombre y teléfono obligatorios; un teléfono que ya existe o se repite se omite con un aviso. */
export const createContactsEntity = (port: ContactTransferPort): EntityTransfer => ({
  requiredColumns: ['full_name', 'phone'],

  validate: async (tenantId, table) => {
    const known = await port.existingPhones(tenantId, [...new Set(table.rows.map((row) => row.values['phone'] ?? ''))]);
    const seen = new Set<string>();
    const errors: RowIssue[] = [];
    const warnings: RowIssue[] = [];
    const records: ImportRecord[] = [];
    for (const { number, values } of table.rows) {
      const problems: string[] = [];
      const fullName = values['full_name'] ?? '';
      const phone = values['phone'] ?? '';
      const email = values['email'] ?? '';
      const channel = contactSchema.shape.channel.safeParse(values['channel'] || 'whatsapp');
      const tags = (values['tags'] ?? '')
        .split('|')
        .map((tag) => tag.trim())
        .filter(Boolean);
      const notes = values['notes'] ?? '';
      if (fullName.length < 2 || fullName.length > 120) problems.push('El nombre debe tener entre 2 y 120 caracteres.');
      if (!E164.test(phone)) problems.push('El teléfono debe ir con código de país, por ejemplo +573001234567.');
      if (email && !EMAIL.test(email)) problems.push('El correo no es válido.');
      if (!channel.success) problems.push(`El canal debe ser uno de: ${CHANNELS.join(', ')}.`);
      if (tags.length > 10 || tags.some((tag) => tag.length > 30)) problems.push('Máximo 10 etiquetas de hasta 30 caracteres, separadas por |.');
      if (notes.length > 500) problems.push('Las notas admiten hasta 500 caracteres.');
      if (problems.length > 0 || !channel.success) {
        errors.push({ row: number, message: problems.join(' ') });
        continue;
      }
      if (known.has(phone) || seen.has(phone)) {
        warnings.push({ row: number, message: 'Ya existe un contacto con este teléfono; se omite.' });
        continue;
      }
      seen.add(phone);
      const contact: ImportedContact = { fullName, phone, email: email || null, channel: channel.data, tags, notes: notes || null };
      records.push({ rows: 1, data: contact });
    }
    return { records, validRows: records.length, skippedRows: warnings.length, errors, warnings };
  },

  apply: (tenantId, _userId, data) => port.create(tenantId, contactSchema.parse(data)),

  exportHeaders: HEADERS,
  exportRows: async function* (tenantId, filters): AsyncIterable<CsvValue[]> {
    for await (const contact of port.all(tenantId, filters['q'] ? { text: filters['q'] } : {})) {
      yield [contact.fullName, contact.phone, contact.email, contact.channel, contact.tags.join('|'), contact.notes];
    }
  },
});
