import type { components } from '@salepilot/contract';
import type { RateLimiter } from '../../../shared/rateLimit/rateLimiter.js';
import type { AgendaSettings, BookingRecord, BookingStatus, ProfessionalRecord, ServiceRecord, WaitlistRecord, WaitlistStatus } from '../domain/types.js';

export interface Page<T> {
  items: T[];
  next: string | null;
}

export interface BookingFilter {
  statuses?: readonly BookingStatus[];
  /** Rango de inicio: `[from, to)`. */
  from?: Date;
  to?: Date;
  productId?: string;
  professionalId?: string;
  contactId?: string;
  /** Texto normalizado (sin tildes, en minúsculas). */
  text?: string;
  sort: 'startsAt_asc' | 'startsAt_desc' | 'createdAt_desc';
}

export interface WaitlistFilter {
  statuses?: readonly WaitlistStatus[];
  productId?: string;
  from?: Date;
  to?: Date;
}

export type IdempotencyScope = 'panel-booking' | 'store-booking' | 'waitlist-join' | 'waitlist-accept';

export interface IdempotencyRecord {
  tenantId: string;
  scope: IdempotencyScope;
  /** Resumen de la clave: la clave en claro no se guarda. */
  keyHash: string;
  requestHash: string;
  /** Reservas creadas (o la entrada de la lista de espera). */
  resultIds: string[];
  createdAt: Date;
}

/** Persistencia de la agenda. Toda consulta por negocio lleva `tenantId`. */
export interface BookingStore {
  /**
   * Serializa los cambios de la agenda de un negocio (sin transacciones): mientras corre `task` nadie más del mismo
   * negocio reserva, así que dos personas no toman el mismo cupo.
   */
  withAgendaLock<T>(tenantId: string, task: () => Promise<T>): Promise<T>;

  /** Lo que declaró el negocio sobre si vende servicios con cita; `null` si nadie lo declaró. */
  getActivation(tenantId: string): Promise<boolean | null>;
  saveActivation(tenantId: string, sellsServices: boolean, now: Date): Promise<void>;

  getSettings(tenantId: string): Promise<AgendaSettings | null>;
  saveSettings(tenantId: string, settings: AgendaSettings, now: Date): Promise<void>;

  findService(tenantId: string, productId: string): Promise<ServiceRecord | null>;
  /** Los servicios configurados del negocio (pocos: uno por producto reservable). */
  listServices(tenantId: string): Promise<ServiceRecord[]>;
  saveService(record: ServiceRecord): Promise<void>;

  listProfessionals(tenantId: string): Promise<ProfessionalRecord[]>;
  saveProfessional(record: ProfessionalRecord): Promise<void>;

  /** Reserva `count` números consecutivos y devuelve el primero. */
  nextSequence(tenantId: string, count: number): Promise<number>;
  insertBookings(records: readonly BookingRecord[]): Promise<void>;
  saveBooking(record: BookingRecord): Promise<void>;
  findBooking(tenantId: string, id: string): Promise<BookingRecord | null>;
  findBookings(tenantId: string, ids: readonly string[]): Promise<BookingRecord[]>;
  seriesBookings(tenantId: string, seriesId: string): Promise<BookingRecord[]>;
  listBookings(tenantId: string, filter: BookingFilter, query: { limit: number; cursor?: string }): Promise<Page<BookingRecord>>;
  /** Reservas abiertas que terminan después de `from` (y empiezan antes de `to`, si llega). */
  openBookings(tenantId: string, from: Date, to?: Date): Promise<BookingRecord[]>;
  countCreatedSince(tenantId: string, since: Date): Promise<number>;
  countOpenByPhone(tenantId: string, phone: string, now: Date): Promise<number>;

  insertWaitlist(record: WaitlistRecord): Promise<void>;
  saveWaitlist(record: WaitlistRecord): Promise<void>;
  findWaitlist(tenantId: string, id: string): Promise<WaitlistRecord | null>;
  listWaitlist(tenantId: string, filter: WaitlistFilter, query: { limit: number; cursor?: string }): Promise<Page<WaitlistRecord>>;
  /** Entradas `waiting` y `offered` del servicio (o de todos), por orden de llegada. */
  activeWaitlist(tenantId: string, productId?: string): Promise<WaitlistRecord[]>;
  countActiveWaitlistByPhone(tenantId: string, phone: string): Promise<number>;
  /** Negocios con ofertas vencidas (para el trabajo programado, que recorre todos). */
  tenantsWithExpiredOffers(now: Date, limit: number): Promise<string[]>;

  findIdempotent(tenantId: string, scope: IdempotencyScope, keyHash: string): Promise<IdempotencyRecord | null>;
  saveIdempotent(record: IdempotencyRecord): Promise<void>;

  /** Ley 1581: retira los datos personales de las reservas y la lista de espera del contacto. */
  anonymizeContact(tenantId: string, contactId: string): Promise<void>;
}

/** Un producto activo del catálogo, visto como servicio. */
export interface ServiceProduct {
  id: string;
  slug: string;
  title: string;
  priceCop: number;
  tax: { applies: boolean; ratePercentage: number };
  createdAt: Date;
}

export interface ServiceCatalog {
  findById(tenantId: string, productId: string): Promise<ServiceProduct | null>;
  findBySlug(tenantId: string, slug: string): Promise<ServiceProduct | null>;
  findByIds(tenantId: string, ids: readonly string[]): Promise<ServiceProduct[]>;
  list(tenantId: string, query: { text?: string; limit: number; cursor?: string }): Promise<Page<ServiceProduct>>;
}

export interface Person {
  id: string;
  fullName: string;
  phone: string;
  email: string | null;
}

export interface BookingContacts {
  find(tenantId: string, id: string): Promise<Person | null>;
  /** Compra sin cuenta: nunca revela ni cambia el contacto ya registrado con ese teléfono. */
  findOrCreate(tenantId: string, input: { fullName: string; phone: string; email: string | null }): Promise<{ id: string }>;
}

export interface BookingGate {
  requireFeature(tenantId: string, feature: 'bookings' | 'bookings.recurrence' | 'bookings.waitlist'): Promise<void>;
  requireWithinLimit(tenantId: string, key: 'bookings_month' | 'booking.professionals', currentUsage: number): Promise<void>;
}

/** Datos del vendedor que acompañan los correos (Ley 1480). */
export interface BookingSeller {
  businessName: string;
  companyName: string;
  nit: string;
  address: string;
  phone: string;
  supportEmail: string;
}

export interface BookingNotices {
  /** Aviso en tiempo real al panel (sin datos personales). */
  event(tenantId: string, event: BookingPanelEvent): void;
  /** Mensaje del sistema en el hilo de la conversación de origen; no sale por el canal. */
  conversation(tenantId: string, conversationId: string, notice: ConversationNotice): Promise<void>;
  /** Correo a la persona; se envía en segundo plano y un fallo nunca revierte el cambio. */
  mail(tenantId: string, input: { to: string; subject: string; text: (context: { seller: BookingSeller; storeUrl: string }) => string }): void;
}

export type BookingPanelEvent =
  | { type: 'booking.created' | 'booking.updated'; data: components['schemas']['PanelBookingEvent'] }
  | { type: 'waitlist.updated'; data: components['schemas']['PanelWaitlistEvent'] };

export type ConversationNotice =
  | { type: 'booking_event'; text: string; bookingEvent: components['schemas']['MessageBookingEvent'] }
  | { type: 'waitlist_event'; text: string; waitlistEvent: components['schemas']['MessageWaitlistEvent'] };

/** Acceso sin cuenta a una reserva o a una entrada de la lista de espera. */
export interface BookingAccess {
  tokenFor(kind: 'booking' | 'waitlist', id: string): string;
  verifyToken(kind: 'booking' | 'waitlist', id: string, token: string): boolean;
  sessionFor(kind: 'booking' | 'waitlist', id: string, now: Date, minutes: number): { value: string; expiresAt: Date };
  verifySession(kind: 'booking' | 'waitlist', id: string, value: string | undefined, now: Date): boolean;
  digest(value: string): string;
}

export interface BookingDeps {
  store: BookingStore;
  catalog: ServiceCatalog;
  contacts: BookingContacts;
  gate: BookingGate;
  notices: BookingNotices;
  access: BookingAccess;
  limiter: RateLimiter;
  /** Tienda publicada del host (404 `store_unavailable` si no la hay). */
  shops: { resolve(host: string): Promise<{ tenantId: string }> };
  /** `true` si la conversación del asistente existe y es de este negocio. */
  conversations: { isStoreAssistant(tenantId: string, conversationId: string): Promise<boolean> };
  clock: { now(): Date };
}
