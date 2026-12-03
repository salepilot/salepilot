import { z } from 'zod';
import { env } from '@/shared/config/env';

/** Bandera de entorno: oculta el aviso de passkeys y verificación en dos pasos (fase 2) si no se quiere anunciar. */
export const isUpcomingMethodsVisible = (): boolean => env.VITE_AUTH_UPCOMING_METHODS_VISIBLE;

/** Métodos de acceso de la persona (contrato 0.2, GET /auth/me → methods). */
const accessMethodsSchema = z.object({
  password: z.boolean(),
  google: z.boolean(),
  identities: z.array(z.object({ id: z.string(), provider: z.literal('google') })),
});

export type AccessMethodsData = z.infer<typeof accessMethodsSchema>;

/** Valida solo lo que el front usa; una respuesta inesperada devuelve null y la pantalla muestra el error. */
export const parseAccessMethods = (value: unknown): AccessMethodsData | null => {
  const parsed = accessMethodsSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
};

/** Cuántos métodos de acceso tiene la persona: contraseña, identidades externas y passkeys (el código por correo es recuperación y no cuenta). */
export const countAccessMethods = (methods: AccessMethodsData, passkeys: number): number => (methods.password ? 1 : 0) + methods.identities.length + passkeys;

/** El único proveedor externo de la fase 1 es Google. */
export const findGoogleIdentity = (methods: AccessMethodsData) => methods.identities.find((identity) => identity.provider === 'google');
