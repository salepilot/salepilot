import { z } from 'zod';
import { t } from '@/shared/i18n';

/** Paso 1. Los mensajes salen del catálogo; el servidor no revela si el correo existe, y aquí tampoco. */
export const credentialsSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, t('access.validation.emailRequired'))
    .max(254, t('access.validation.emailInvalid'))
    .pipe(z.email(t('access.validation.emailInvalid'))),
  password: z.string().min(1, t('access.validation.passwordRequired')).max(256, t('access.validation.passwordRequired')),
});
export type CredentialsValues = z.infer<typeof credentialsSchema>;

/** Código TOTP de 6 dígitos. */
export const codeSchema = z.object({
  code: z.string().regex(/^[0-9]{6}$/, t('access.validation.codeFormat')),
});
export type CodeValues = z.infer<typeof codeSchema>;

export const CODE_LENGTH = 6;
const PASTE_FORMAT = 'text';

/** Deja solo dígitos y corta a 6: sirve para teclear y para pegar «123 456» o «123-456» desde el portapapeles. */
export const sanitizeCode = (raw: string): string => raw.replace(/\D/g, '').slice(0, CODE_LENGTH);

/** Texto del portapapeles de un evento de pegado. */
export const readPastedText = (event: { clipboardData: DataTransfer }): string => event.clipboardData.getData(PASTE_FORMAT);
