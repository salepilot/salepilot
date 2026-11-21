import { z } from 'zod';
import type { TranslationKey } from '@/shared/i18n/types';

const PASSWORD_MIN = 8;
const BUSINESS_MAX = 160;
const NAME_MAX = 120;
const TEXT_MIN = 2;

type Translate = (key: TranslationKey) => string;

/** Paso 1: correo. */
export const createSignupEmailSchema = (t: Translate) =>
  z.object({
    email: z.string().email(t('auth.validation.emailInvalid')),
  });

export type SignupEmailValues = z.infer<ReturnType<typeof createSignupEmailSchema>>;

const createPasswordSchema = (t: Translate) =>
  z
    .string()
    .min(PASSWORD_MIN, t('auth.validation.passwordMin'))
    .regex(/[A-Za-z]/, t('auth.validation.passwordLetter'))
    .regex(/[0-9]/, t('auth.validation.passwordNumber'));

/** Paso 3: datos del negocio. La contraseña es opcional (puede crearse luego en Métodos de acceso). */
export const createSignupDetailsSchema = (t: Translate, options: { requireBusiness?: boolean } = {}) =>
  z.object({
    fullName: z.string().min(TEXT_MIN, t('auth.validation.nameMin')).max(NAME_MAX, t('auth.validation.nameMax')),
    // Con invitación no se crea negocio: el campo no existe en el formulario y se acepta vacío.
    businessName:
      options.requireBusiness === false
        ? z.string().max(BUSINESS_MAX, t('auth.validation.companyMax'))
        : z.string().min(TEXT_MIN, t('auth.validation.companyMin')).max(BUSINESS_MAX, t('auth.validation.companyMax')),
    password: z.union([z.literal(''), createPasswordSchema(t)]),
    acceptTerms: z.boolean().refine((accepted) => accepted === true, t('auth.validation.termsRequired')),
  });

export type SignupDetailsValues = z.infer<ReturnType<typeof createSignupDetailsSchema>>;

/** Lo que se conserva al volver a corregir el correo; la contraseña y los términos nunca se guardan. */
export type SignupDraft = Pick<SignupDetailsValues, 'fullName' | 'businessName'>;
