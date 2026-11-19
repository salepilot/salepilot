import { AppError, versionConflict } from '../../../shared/errors.js';

/** ETag de una versión numérica: `"3"`. */
export const etagOf = (version: number): string => `"${version}"`;

/**
 * Lee `If-Match` (`"3"`, `W/"3"` o `3`). Sin la cabecera, 428: el cliente debe decir qué versión editó, así una edición
 * nunca pisa a otra sin saberlo.
 */
export const parseIfMatch = (header: string | string[] | undefined): number => {
  const value = Array.isArray(header) ? header[0] : header;
  if (value === undefined || value.trim() === '') {
    throw new AppError(428, 'precondition_required', 'Falta la versión que estás editando (If-Match). Vuelve a cargar e inténtalo otra vez.');
  }
  const match = value.trim().match(/^(?:W\/)?"?(\d{1,9})"?$/);
  if (!match?.[1]) {
    throw new AppError(400, 'bad_request', 'La versión que estás editando no es válida.');
  }
  return Number(match[1]);
};

/** 409 `version_conflict` si la versión editada ya no es la vigente. */
export const assertVersion = (current: number, expected: number): void => {
  if (current !== expected) {
    throw versionConflict();
  }
};
