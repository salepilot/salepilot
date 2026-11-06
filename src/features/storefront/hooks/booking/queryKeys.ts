import { commerceKeys } from '@/shared/commerce/queryKeys';

export const bookingKeys = {
  availability: (slug: string, from: string, to: string, participants: number, professionalId: string | null) =>
    [...commerceKeys.storeBookingAvailabilityAll, slug, from, to, participants, professionalId] as const,
  quote: (slug: string, participants: number) => ['store-booking-quote', slug, participants] as const,
  detail: (id: string) => ['store-booking', id] as const,
  waitlist: (id: string) => ['store-waitlist', id] as const,
};
