import type { components } from '@salepilot/contract';
import { AppError } from '../../../shared/errors.js';
import { OPEN_STATUSES } from '../domain/rules.js';
import type { BookingDeps } from './ports.js';

type Activation = components['schemas']['BookingActivation'];

export const SERVICES_NOT_ENABLED = 'services_not_enabled';

/**
 * La agenda solo existe para negocios que venden servicios. Lo declara el propietario o la administración; mientras
 * nadie lo declare se deduce (hay un servicio con reserva activa o ya hay reservas), para no apagar negocios que ya
 * usaban la agenda antes de existir esta declaración.
 */
export const getActivation = async (deps: BookingDeps, tenantId: string): Promise<Activation> => {
  const declared = await deps.store.getActivation(tenantId);
  if (declared !== null) return { sellsServices: declared, isDeclared: true };
  const hasEnabledService = (await deps.store.listServices(tenantId)).some((service) => service.isEnabled);
  if (hasEnabledService) return { sellsServices: true, isDeclared: false };
  const anyBooking = await deps.store.listBookings(tenantId, { sort: 'createdAt_desc' }, { limit: 1 });
  return { sellsServices: anyBooking.items.length > 0, isDeclared: false };
};

export const servicesEnabled = async (deps: BookingDeps, tenantId: string): Promise<boolean> => (await getActivation(deps, tenantId)).sellsServices;

/** 403 `services_not_enabled`: el negocio no vende servicios, así que no hay agenda. */
export const requireServices = async (deps: BookingDeps, tenantId: string): Promise<void> => {
  if (!(await servicesEnabled(deps, tenantId))) {
    throw new AppError(403, SERVICES_NOT_ENABLED, 'Este negocio no vende servicios con cita. Actívalo en «Mi tienda» para usar la agenda.');
  }
};

export const updateActivation = async (
  deps: BookingDeps,
  tenantId: string,
  input: components['schemas']['BookingActivationUpdate'],
): Promise<Activation> => {
  const current = await getActivation(deps, tenantId);
  if (current.isDeclared && current.sellsServices === input.sellsServices) return current;
  if (!input.sellsServices) {
    // Apagar la agenda con citas por atender dejaría a clientes sin servicio: se atienden o se cancelan primero.
    const open = await deps.store.openBookings(tenantId, deps.clock.now());
    const count = open.filter((booking) => OPEN_STATUSES.includes(booking.status)).length;
    if (count > 0) throw new AppError(409, 'open_bookings_exist', 'Hay reservas abiertas. Atiéndelas o cancélalas antes de desactivar la agenda.', { count });
  }
  await deps.store.saveActivation(tenantId, input.sellsServices, deps.clock.now());
  return { sellsServices: input.sellsServices, isDeclared: true };
};
