import { APPEARANCE_FIELD, type StoreAppearance } from './appearance.constants';
import { isAccessibleAccent, isAccessiblePrimary } from './palette';
import { STORE_TEMPLATES } from './templates.constants';

export type AppearanceIssueCode =
  | 'primary_contrast'
  | 'accent_contrast'
  | 'sections_mismatch'
  | 'required_section_off';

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

  const template = STORE_TEMPLATES[appearance.templateId];
  const sameSections =
    appearance.sections.length === template.sections.length &&
    template.sections.every((allowed, index) => appearance.sections[index]?.key === allowed.key);
  if (!sameSections) {
    issues.push({ code: 'sections_mismatch', field: APPEARANCE_FIELD.sections });
    return issues;
  }
  template.sections.forEach((allowed, index) => {
    if (allowed.required && appearance.sections[index]?.enabled !== true) {
      issues.push({ code: 'required_section_off', field: `appearance.sections.${allowed.key}` });
    }
  });
  return issues;
};
