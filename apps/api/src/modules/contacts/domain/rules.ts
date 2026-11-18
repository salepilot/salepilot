import type { FieldError } from '../../../shared/errors.js';

/** PROPUESTA (ajustable): límites de contactos. */
export const CONTACT_LIMITS = {
  fullNameMax: 120,
  maxTags: 20,
  tagMax: 30,
  notesMax: 2000,
  pageSize: 20,
  maxPageSize: 100,
  searchMax: 100,
} as const;

/** E.164: `+`, código de país sin cero inicial y hasta 15 dígitos en total. */
export const PHONE_E164 = /^\+[1-9]\d{7,14}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Minúsculas y sin tildes: la búsqueda no distingue mayúsculas ni acentos. */
export const normalizeText = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

export const searchTextOf = (fullName: string, phone: string): string => normalizeText(`${fullName} ${phone}`);

export const validateNewContact = (input: { fullName: string; phone: string; email?: string | null | undefined }): FieldError[] => {
  const problems: FieldError[] = [];
  const name = input.fullName.trim();
  if (name.length === 0 || name.length > CONTACT_LIMITS.fullNameMax) {
    problems.push({ field: 'fullName', error: `Escribe un nombre de hasta ${CONTACT_LIMITS.fullNameMax} caracteres.` });
  }
  if (!PHONE_E164.test(input.phone.trim())) {
    problems.push({ field: 'phone', error: 'Escribe el teléfono con el código del país, por ejemplo +573001234567.' });
  }
  if (input.email !== undefined && input.email !== null && !EMAIL.test(input.email.trim())) {
    problems.push({ field: 'email', error: 'Escribe un correo válido.' });
  }
  return problems;
};

export const validateContactEdit = (input: { tags?: string[] | undefined; notes?: string | null | undefined }): FieldError[] => {
  const problems: FieldError[] = [];
  if (input.tags) {
    if (input.tags.length > CONTACT_LIMITS.maxTags || input.tags.some((tag) => tag.trim().length === 0 || tag.length > CONTACT_LIMITS.tagMax)) {
      problems.push({ field: 'tags', error: `Hasta ${CONTACT_LIMITS.maxTags} etiquetas de 1 a ${CONTACT_LIMITS.tagMax} caracteres.` });
    }
  }
  if (typeof input.notes === 'string' && input.notes.length > CONTACT_LIMITS.notesMax) {
    problems.push({ field: 'notes', error: `Las notas admiten hasta ${CONTACT_LIMITS.notesMax} caracteres.` });
  }
  return problems;
};
