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

/** Código de recuperación `XXXXX-XXXXX` (10 caracteres alfanuméricos; el guion lo pone el formulario). */
export const RECOVERY_CODE_CHARS = 10;
const RECOVERY_GROUP = 5;
const RECOVERY_SEPARATOR = '-';

export const recoveryCodeSchema = z.object({
  code: z.string().regex(/^[0-9A-Z]{5}-[0-9A-Z]{5}$/, t('access.validation.recoveryFormat')),
});

/**
 * Normaliza lo tecleado o pegado: mayúsculas, solo letras y dígitos (fuera espacios y guiones), corta a 10 y pone el
 * guion tras el quinto carácter. El servidor normaliza además I/L → 1 y O → 0; aquí no se adivina.
 */
export const sanitizeRecoveryCode = (raw: string): string => {
  const clean = raw.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, RECOVERY_CODE_CHARS);
  return clean.length > RECOVERY_GROUP ? `${clean.slice(0, RECOVERY_GROUP)}${RECOVERY_SEPARATOR}${clean.slice(RECOVERY_GROUP)}` : clean;
};

/** Texto del portapapeles de un evento de pegado. */
export const readPastedText = (event: { clipboardData: DataTransfer }): string => event.clipboardData.getData(PASTE_FORMAT);
