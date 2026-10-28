import { z } from 'zod';
import type { TranslationKey } from '@/shared/i18n/types';

const PASSWORD_MIN = 8;
const CONFIRM_FIELD = ['confirmPassword'];

type Translate = (key: TranslationKey) => string;

export const createLoginSchema = (t: Translate) =>
  z.object({
    email: z.string().min(1, t('auth.validation.emailInvalid')).email(t('auth.validation.emailInvalid')),
    password: z.string().min(1, t('auth.validation.passwordRequired')),
  });
export type LoginFormValues = z.infer<ReturnType<typeof createLoginSchema>>;

export const createForgotPasswordSchema = (t: Translate) => z.object({ email: z.string().email(t('auth.validation.emailInvalid')) });
export type ForgotPasswordFormValues = z.infer<ReturnType<typeof createForgotPasswordSchema>>;

export const createResetPasswordSchema = (t: Translate) =>
  z
    .object({
      password: z.string().min(PASSWORD_MIN, t('auth.validation.passwordMin')),
      confirmPassword: z.string().min(1, t('auth.validation.confirmRequired')),
    })
    .refine((data) => data.password === data.confirmPassword, {
      message: t('auth.validation.passwordsDiffer'),
      path: CONFIRM_FIELD,
    });
export type ResetPasswordFormValues = z.infer<ReturnType<typeof createResetPasswordSchema>>;
