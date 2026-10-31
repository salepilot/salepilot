export const bookingKeys = {
  availability: (slug: string, from: string, to: string, participants: number, professionalId: string | null) =>
    ['store-booking-availability', slug, from, to, participants, professionalId] as const,
  quote: (slug: string, participants: number) => ['store-booking-quote', slug, participants] as const,
  detail: (id: string) => ['store-booking', id] as const,
  waitlist: (id: string) => ['store-waitlist', id] as const,
};
