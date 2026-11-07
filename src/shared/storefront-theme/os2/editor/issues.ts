import type { TranslationKey } from '@/shared/i18n/types';
import type { TemplateIssue } from '../schema/validate';

/** Cada código de validación tiene un texto en el catálogo; un código futuro no rompe la pantalla. */
export const TEMPLATE_ISSUE_MESSAGE: Readonly<Record<string, TranslationKey>> = {
  text_invalid: 'storeSettings.os2.issueTextInvalid',
  text_too_long: 'storeSettings.os2.issueTextTooLong',
  url_invalid: 'storeSettings.os2.issueUrlInvalid',
  url_scheme: 'storeSettings.os2.issueUrlScheme',
  image_invalid: 'storeSettings.os2.issueImageInvalid',
  image_url: 'storeSettings.os2.issueImageUrl',
  image_alt: 'storeSettings.os2.issueImageAlt',
  image_size: 'storeSettings.os2.issueImageSize',
  image_focal: 'storeSettings.os2.issueImageFocal',
  color_invalid: 'storeSettings.os2.issueColorInvalid',
  select_invalid: 'storeSettings.os2.issueSelectInvalid',
  range_invalid: 'storeSettings.os2.issueRangeInvalid',
  checkbox_invalid: 'storeSettings.os2.issueCheckboxInvalid',
  section_duplicate: 'storeSettings.os2.issueSectionDuplicate',
  section_missing: 'storeSettings.os2.issueSectionMissing',
  section_orphan: 'storeSettings.os2.issueSectionOrphan',
  section_unknown: 'storeSettings.os2.issueSectionUnknown',
  section_limit: 'storeSettings.os2.issueSectionLimit',
  section_page: 'storeSettings.os2.issueSectionPage',
  section_locked: 'storeSettings.os2.issueSectionLocked',
  block_duplicate: 'storeSettings.os2.issueBlockDuplicate',
  block_missing: 'storeSettings.os2.issueBlockMissing',
  block_limit: 'storeSettings.os2.issueBlockLimit',
  block_unknown: 'storeSettings.os2.issueBlockUnknown',
};

export const issueMessageKey = (code: string): TranslationKey =>
  TEMPLATE_ISSUE_MESSAGE[code] ?? 'storeSettings.os2.issueUnknown';

/** Errores y advertencias de una sección concreta, ya separados de la ruta de la plantilla. */
export interface SectionIssue {
  code: string;
  messageKey: TranslationKey;
  severity: TemplateIssue['severity'];
  /** Ruta relativa a la sección: `settings.title` o `blocks.social_1.settings.url`. */
  path: string;
}

export const issuesForSection = (issues: readonly TemplateIssue[], sectionId: string): readonly SectionIssue[] => {
  const prefix = `sections.${sectionId}.`;
  return issues
    .filter((issue) => issue.path.startsWith(prefix))
    .map((issue) => ({
      code: issue.code,
      messageKey: issueMessageKey(issue.code),
      severity: issue.severity,
      path: issue.path.slice(prefix.length),
    }));
};

/** Errores de los ajustes de una sección o bloque, indexados por campo (`title`, `image.alt`...). */
export const settingsErrors = (
  issues: readonly SectionIssue[],
  scope: 'settings' | `blocks.${string}.settings`,
): Readonly<Record<string, SectionIssue>> => {
  const prefix = `${scope}.`;
  const errors: Record<string, SectionIssue> = {};
  for (const issue of issues) {
    if (issue.severity !== 'error' || !issue.path.startsWith(prefix)) continue;
    const field = issue.path.slice(prefix.length);
    if (field !== '' && errors[field] === undefined) errors[field] = issue;
  }
  return errors;
};
