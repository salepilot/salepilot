import * as z from 'zod';
import { RUT_ACCEPTED_TYPES, RUT_MAX_BYTES } from '../api/storeSettings.constants';

const isAcceptedType = (type: string): boolean => RUT_ACCEPTED_TYPES.some((accepted) => accepted === type);

/** Devuelve el mensaje de error si el archivo no sirve como copia del RUT, o null si es válido. */
export const validateRutFile = (file: File, errorMessage: string): string | null => {
  const schema = z
    .instanceof(File)
    .refine((value) => isAcceptedType(value.type), errorMessage)
    .refine((value) => value.size > 0 && value.size <= RUT_MAX_BYTES, errorMessage);
  const result = schema.safeParse(file);
  return result.success ? null : errorMessage;
};
