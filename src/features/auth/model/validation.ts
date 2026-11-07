import { z } from 'zod';
import type { TranslationKey } from '@/shared/i18n/types';

const PASSWORD_MIN = 8;
const CONFIRM_FIELD = ['confirmPassword'];

type Translate = (key: TranslationKey) => string;

/** Acceso, paso 1: correo. */
export const createAccessEmailSchema = (t: Translate) =>
  z.object({
    email: z.string().min(1, t('auth.validation.emailInvalid')).email(t('auth.validation.emailInvalid')),
  });
export type AccessEmailValues = z.infer<ReturnType<typeof createAccessEmailSchema>>;

/** Acceso, paso 2: contraseña (solo obligatoria; la política se aplica al crearla, no al entrar). */
export const createAccessPasswordSchema = (t: Translate) =>
  z.object({
    password: z.string().min(1, t('auth.validation.passwordRequired')),
  });
export type AccessPasswordValues = z.infer<ReturnType<typeof createAccessPasswordSchema>>;

export const createForgotPasswordSchema = (t: Translate) => z.object({ email: z.string().email(t('auth.validation.emailInvalid')) });
export type ForgotPasswordFormValues = z.infer<ReturnType<typeof createForgotPasswordSchema>>;

export const createResetPasswordSchema = (t: Translate) =>
  z
    .object({
      password: z
        .string()
        .min(PASSWORD_MIN, t('auth.validation.passwordMin'))
        .regex(/[A-Za-z]/, t('auth.validation.passwordLetter'))
        .regex(/[0-9]/, t('auth.validation.passwordNumber')),
      confirmPassword: z.string().min(1, t('auth.validation.confirmRequired')),
    })
    .refine((data) => data.password === data.confirmPassword, {
      message: t('auth.validation.passwordsDiffer'),
      path: CONFIRM_FIELD,
    });
export type ResetPasswordFormValues = z.infer<ReturnType<typeof createResetPasswordSchema>>;

/** Cambiar contraseña estando autenticado: contraseña actual + nueva con la política común. */
export const createChangePasswordSchema = (t: Translate) =>
  z
    .object({
      currentPassword: z.string().min(1, t('auth.validation.passwordRequired')),
      newPassword: z
        .string()
        .min(PASSWORD_MIN, t('auth.validation.passwordMin'))
        .regex(/[A-Za-z]/, t('auth.validation.passwordLetter'))
        .regex(/[0-9]/, t('auth.validation.passwordNumber')),
      confirmPassword: z.string().min(1, t('auth.validation.confirmRequired')),
    })
    .refine((data) => data.newPassword === data.confirmPassword, {
      message: t('auth.validation.passwordsDiffer'),
      path: CONFIRM_FIELD,
    });
export type ChangePasswordValues = z.infer<ReturnType<typeof createChangePasswordSchema>>;

/** Nombre visible de una passkey; se recorta antes de guardar. */
export const createPasskeyNameSchema = (t: Translate) =>
  z.object({
    name: z
      .string()
      .trim()
      .min(1, t('auth.validation.passkeyNameRequired'))
      .max(60, t('auth.validation.passkeyNameTooLong')),
  });
export type PasskeyNameValues = z.infer<ReturnType<typeof createPasskeyNameSchema>>;
