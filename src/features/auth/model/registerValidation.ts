import { z } from 'zod';
import type { TranslationKey } from '@/shared/i18n/types';

const PASSWORD_MIN = 8;
const COMPANY_MAX = 100;
const NAME_MAX = 80;
const TEXT_MIN = 2;

/** Esquema de registro; los mensajes se traducen con la función `t` de la pantalla. */
export const createRegisterSchema = (t: (key: TranslationKey) => string) =>
  z.object({
    companyName: z.string().min(TEXT_MIN, t('auth.validation.companyMin')).max(COMPANY_MAX, t('auth.validation.companyMax')),
    fullName: z.string().min(TEXT_MIN, t('auth.validation.nameMin')).max(NAME_MAX, t('auth.validation.nameMax')),
    email: z.string().email(t('auth.validation.emailInvalid')),
    password: z
      .string()
      .min(PASSWORD_MIN, t('auth.validation.passwordMin'))
      .regex(/[A-Za-z]/, t('auth.validation.passwordLetter'))
      .regex(/[0-9]/, t('auth.validation.passwordNumber')),
    acceptedTerms: z.boolean().refine((accepted) => accepted === true, t('auth.validation.termsRequired')),
  });

export type RegisterFormValues = z.infer<ReturnType<typeof createRegisterSchema>>;
