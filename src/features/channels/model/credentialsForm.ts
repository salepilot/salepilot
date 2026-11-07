import { z } from 'zod';
import { t } from '@/shared/i18n';
import { CREDENTIAL_FIELDS, type CredentialProvider } from '../channels.constants';

/** Valores del formulario por nombre de campo del contrato. Viven solo mientras el formulario está abierto: nunca en almacenamiento ni en la URL. */
export type CredentialsFormValues = Record<string, string>;

const isEmail = (value: string): boolean => z.email().safeParse(value).success;

/** El esquema sale de la tabla de campos del proveedor: no hay validaciones escritas a mano por proveedor. */
export const credentialsFormSchema = (provider: CredentialProvider) => {
  const shape: Record<string, z.ZodString> = {};
  for (const field of CREDENTIAL_FIELDS[provider]) {
    const message = t(field.error, { min: field.min });
    // Una clave se guarda tal como se escribe; el resto se recorta.
    const base = field.input === 'password' ? z.string() : z.string().trim();
    const sized = base.max(field.max, message);
    const required = field.required ? sized.min(field.min, message) : sized;
    shape[field.name] = field.input === 'email' ? required.refine(isEmail, message) : required;
  }
  return z.object(shape);
};

export const emptyCredentialsValues = (provider: CredentialProvider): CredentialsFormValues =>
  Object.fromEntries(CREDENTIAL_FIELDS[provider].map((field) => [field.name, '']));
