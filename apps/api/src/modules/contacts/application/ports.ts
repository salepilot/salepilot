import type { ContactChannel, ContactRecord } from '../domain/types.js';

export interface Clock {
  now(): Date;
}

export interface WriteGate {
  requireWritable(tenantId: string): Promise<void>;
}

export interface ContactPage {
  items: ContactRecord[];
  next: string | null;
}

/** Contactos de cada negocio. Toda consulta lleva `tenantId`. */
export interface ContactStore {
  /** `exists` si el teléfono ya es de otro contacto del negocio (índice único). */
  insert(contact: ContactRecord): Promise<'created' | 'exists'>;
  findById(tenantId: string, id: string): Promise<ContactRecord | null>;
  findByPhone(tenantId: string, phone: string): Promise<ContactRecord | null>;
  /** Cuáles de estos teléfonos ya son de un contacto (para validar una importación sin consultar uno por uno). */
  existingPhones(tenantId: string, phones: readonly string[]): Promise<string[]>;
  list(tenantId: string, query: { text?: string; limit: number; cursor?: string }): Promise<ContactPage>;
  update(tenantId: string, id: string, changes: { tags?: string[]; notes?: string | null }): Promise<ContactRecord | null>;
  /** Escribe los totales derivados (recalculados por quien los calcula, nunca incrementados). */
  setTotals(tenantId: string, id: string, totals: { count: number; spentCop: number }): Promise<void>;
  /** Borra los datos personales y libera el teléfono. */
  erase(tenantId: string, id: string, now: Date): Promise<ContactRecord | null>;
}

/** Los pedidos conservan una copia del nombre y el teléfono: al suprimir un contacto también se anonimizan. */
export interface OrderAnonymizer {
  anonymizeContact(tenantId: string, contactId: string): Promise<void>;
}

/** Lo mismo con sus conversaciones, mensajes, adjuntos y devoluciones de llamada. */
export interface ConversationAnonymizer {
  anonymizeContact(tenantId: string, contactId: string): Promise<void>;
}

export interface FindOrCreateInput {
  fullName: string;
  phone: string;
  email: string | null;
  channel: ContactChannel;
  /**
   * Nombre real de la persona, que se pide solo si el contacto es nuevo (una vez por contacto). Si falla o no trae nada, el
   * contacto queda con `fullName`.
   */
  resolveName?: () => Promise<string | null>;
}
