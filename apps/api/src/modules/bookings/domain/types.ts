import type { components } from '@salepilot/contract';

type Schemas = components['schemas'];

export type BookingStatus = Schemas['BookingStatus'];
export type WaitlistStatus = Schemas['WaitlistStatus'];
export type BookingPaymentMode = Schemas['BookingPaymentMode'];
export type BookingPaymentStatus = Schemas['BookingPaymentStatus'];
export type BookingRules = Schemas['BookingRules'];
export type DayHours = Schemas['BookingDayHours'];
export type Closure = Schemas['BookingClosure'];
export type ClosureInput = Schemas['BookingClosureInput'];
export type ServiceConfig = Schemas['BookableServiceUpdate'];
export type ProfessionalInput = Schemas['BookingProfessionalUpdate'];
export type Recurrence = Schemas['BookingRecurrence'];
export type BookingSource = Schemas['Booking']['source'];
export type BookableServiceKind = Schemas['BookableServiceKind'];
export type BookingVenue = Schemas['BookingVenue'];

export interface AgendaSettings extends BookingRules {
  version: number;
  closures: Closure[];
}

export interface ServiceRecord extends ServiceConfig {
  tenantId: string;
  productId: string;
  updatedAt: Date;
}

export interface ProfessionalRecord {
  id: string;
  tenantId: string;
  name: string;
  isActive: boolean;
  /** `null` = horario del negocio. */
  weeklyHours: DayHours[] | null;
  closures: Closure[];
  createdAt: Date;
}

export interface BookingRecord {
  id: string;
  tenantId: string;
  bookingNumber: string;
  status: BookingStatus;
  productId: string;
  productSlug: string;
  serviceName: string;
  startsAt: Date;
  endsAt: Date;
  /** Fin de la cita más el margen posterior: hasta aquí el cupo sigue ocupado. */
  blockedUntil: Date;
  participants: number;
  contactId: string;
  contactName: string;
  contactPhone: string;
  /** Correo para los avisos de esta reserva; no se expone en la API. */
  contactEmail: string | null;
  notes: string | null;
  /** Lugar del evento; `null` (o ausente en reservas anteriores) en una cita. */
  venue?: BookingVenue | null;
  source: BookingSource;
  conversationId: string | null;
  totalCop: number;
  taxAmountCop: number;
  depositCop: number;
  balanceCop: number;
  refundedCop: number;
  paymentMode: BookingPaymentMode;
  paymentStatus: BookingPaymentStatus;
  professionalId: string | null;
  professionalName: string | null;
  seriesId: string | null;
  seriesIndex: number | null;
  seriesTotal: number | null;
  seriesFrequency: Recurrence['frequency'] | null;
  rescheduleCount: number;
  cancelledBy: 'customer' | 'business' | 'system' | null;
  cancelReason: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface WaitlistRecord {
  id: string;
  tenantId: string;
  status: WaitlistStatus;
  productId: string;
  serviceName: string;
  startsAt: Date;
  endsAt: Date;
  blockedUntil: Date;
  participants: number;
  professionalId: string | null;
  professionalName: string | null;
  /** Profesional que pidió la persona (`professionalId` cambia al ofrecer un cupo). */
  requestedProfessionalId: string | null;
  contactId: string;
  contactName: string;
  contactPhone: string;
  contactEmail: string | null;
  offerExpiresAt: Date | null;
  bookingId: string | null;
  conversationId: string | null;
  createdAt: Date;
  updatedAt: Date;
}
