import { APPEARANCE_FIELD, type StoreAppearance, type StoreSectionKey } from './appearance.constants';
import { isAccessibleAccent, isAccessiblePrimary } from './palette';
import { STORE_TEMPLATES } from './templates.constants';

export type AppearanceIssueCode =
  | 'primary_contrast'
  | 'accent_contrast'
  | 'sections_mismatch'
  | 'required_section_off'
  | 'testimonials_unconfirmed';

export interface AppearanceIssue {
  code: AppearanceIssueCode;
  /** Ruta del campo, igual que `details.fields` del 422 del servidor. */
  field: string;
}

/**
 * Reglas que el servidor también aplica: la UI las usa para avisar antes de guardar, no para decidir.
 * Devuelve una lista vacía cuando la apariencia es publicable.
 */
export const validateAppearance = (appearance: StoreAppearance): AppearanceIssue[] => {
  const issues: AppearanceIssue[] = [];
  const { primary, accent } = appearance.colors;
  if (!isAccessiblePrimary(primary)) issues.push({ code: 'primary_contrast', field: APPEARANCE_FIELD.primary });
  if (accent !== null && !isAccessibleAccent(accent)) issues.push({ code: 'accent_contrast', field: APPEARANCE_FIELD.accent });

  // Las opiniones solo se publican si el propietario confirmó que son reales y autorizadas.
  if (appearance.content.testimonials.length > 0 && !appearance.content.testimonialsConfirmed) {
    issues.push({ code: 'testimonials_unconfirmed', field: APPEARANCE_FIELD.testimonialsConfirmed });
  }

  const template = STORE_TEMPLATES[appearance.templateId];
  // El orden es libre dentro de la plantilla; lo que no se admite es una sección ajena, repetida o ausente.
  const templateKeys = new Set<StoreSectionKey>(template.sections.map((allowed) => allowed.key));
  const appearanceKeys = new Set(appearance.sections.map((section) => section.key));
  const sameSections =
    appearance.sections.length === template.sections.length &&
    appearanceKeys.size === appearance.sections.length &&
    [...appearanceKeys].every((key) => templateKeys.has(key));
  if (!sameSections) {
    issues.push({ code: 'sections_mismatch', field: APPEARANCE_FIELD.sections });
    return issues;
  }
  template.sections.forEach((allowed) => {
    const section = appearance.sections.find((candidate) => candidate.key === allowed.key);
    if (allowed.required && section?.enabled !== true) {
      issues.push({ code: 'required_section_off', field: `appearance.sections.${allowed.key}` });
    }
  });
  return issues;
};
