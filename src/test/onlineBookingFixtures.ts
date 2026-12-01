import { db } from '@/mocks/db';

/**
 * El API no admite servicios activos con cobro en línea (`payment_not_configured`), así que la siembra del mock
 * ya no los trae. Las pruebas de la lógica de retención, depósito y pasarela del simulador —que se conserva para
 * cuando exista el cobro— los preparan aquí, escribiendo el estado directamente (sin pasar por `PUT /bookings/services`).
 */
export const enableOnlineBookingPayments = (): void => {
  const serviceOf = (slug: string) => {
    const product = db.products.find((candidate) => candidate.slug === slug);
    const current = product ? db.bookings.services[product.id] : undefined;
    return { product, current };
  };
  const taller = serviceOf('taller-manualidades-ninos');
  if (taller.product && taller.current) db.bookings.services[taller.product.id] = { ...taller.current, paymentMode: 'online', depositPercent: null };
  const sala = serviceOf('sala-fiestas-infantiles');
  if (sala.product && sala.current) db.bookings.services[sala.product.id] = { ...sala.current, paymentMode: 'deposit', depositPercent: 30 };
  for (const record of db.bookings.bookings) {
    if (!record.id.startsWith('bk_seed_') || record.paymentMode !== 'on_site') continue;
    record.paymentMode = 'online';
    record.paymentStatus = 'paid';
    record.depositCop = record.totalCop;
    record.balanceCop = 0;
  }
};
