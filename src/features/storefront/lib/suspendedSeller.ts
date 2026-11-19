import { z } from 'zod';

const sellerSchema = z.object({
  name: z.string().max(200),
  supportEmail: z.string().max(200),
  phone: z.string().max(40),
});

const detailsSchema = z.object({ seller: sellerSchema });

export type SuspendedSeller = z.infer<typeof sellerSchema>;

/**
 * Canal de atención del vendedor que trae el 503 `store_suspended`. Es input externo: se valida con Zod y, si no
 * cumple, no se muestra ningún dato (la tienda igual queda «temporalmente no disponible»).
 */
export const readSuspendedSeller = (details: unknown): SuspendedSeller | null => {
  const parsed = detailsSchema.safeParse(details);
  return parsed.success ? parsed.data.seller : null;
};
