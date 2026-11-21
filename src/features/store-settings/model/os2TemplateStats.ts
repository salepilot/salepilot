import {
  SECTION_SCHEMAS,
  hasTemplateErrors,
  previewAppearanceDocumentSchema,
  resolveTemplateDocument,
  validateTemplateDocument,
} from '@/shared/storefront-theme';
import type { useAppearanceValue } from '../hooks/useAppearanceValue';

type AppearanceValue = ReturnType<typeof useAppearanceValue>['appearance'];

/** Plantillas del documento OS2 resueltas por página y sus conteos y errores, para el resumen de las tareas del editor. */
export function computeOs2TemplateStats(appearance: AppearanceValue) {
  const hasOs2Document = appearance.document !== undefined;
  const os2Template = appearance.document
    ? resolveTemplateDocument(appearance.document, 'home', { allowLocalImages: true })
    : null;
  const os2ProductTemplate = appearance.document
    ? resolveTemplateDocument(appearance.document, 'product', { allowLocalImages: true })
    : null;
  const os2CollectionTemplate = appearance.document
    ? resolveTemplateDocument(appearance.document, 'collection', { allowLocalImages: true })
    : null;
  const os2CartTemplate = appearance.document
    ? resolveTemplateDocument(appearance.document, 'cart', { allowLocalImages: true })
    : null;
  const os2NotFoundTemplate = appearance.document
    ? resolveTemplateDocument(appearance.document, 'not_found', { allowLocalImages: true })
    : null;
  const os2SearchTemplate = appearance.document
    ? resolveTemplateDocument(appearance.document, 'search', { allowLocalImages: true })
    : null;
  const countEnabled = (template: typeof os2ProductTemplate): number =>
    template ? template.order.filter((sectionId) => template.sections[sectionId]?.enabled).length : 0;
  const hasErrorsIn = (template: typeof os2ProductTemplate): boolean =>
    template
      ? hasTemplateErrors(
          validateTemplateDocument(template, SECTION_SCHEMAS, {
            allowLocalImages: true,
            allowBlobImages: false,
            requireAlt: true,
          }),
        )
      : false;
  const os2DocumentValid =
    appearance.document === undefined || previewAppearanceDocumentSchema.safeParse(appearance.document).success;
  const os2Invalid = hasOs2Document && !os2DocumentValid;
  const os2Issues = os2Template
    ? validateTemplateDocument(os2Template, SECTION_SCHEMAS, {
        allowLocalImages: true,
        allowBlobImages: false,
        requireAlt: true,
      })
    : [];
  const os2ProductIssues = os2ProductTemplate
    ? validateTemplateDocument(os2ProductTemplate, SECTION_SCHEMAS, {
        allowLocalImages: true,
        allowBlobImages: false,
        requireAlt: true,
      })
    : [];
  const os2HasErrors = os2Template ? hasTemplateErrors(os2Issues) : false;
  const os2ProductHasErrors = os2ProductTemplate ? hasTemplateErrors(os2ProductIssues) : false;
  const os2ErrorCount = os2Issues.filter((issue) => issue.severity === 'error').length;
  const os2ActiveSections = os2Template
    ? os2Template.order.filter((sectionId) => os2Template.sections[sectionId]?.enabled).length
    : 0;
  const os2HomeSections = os2Template
    ? os2Template.order.filter((sectionId) => {
        const section = os2Template.sections[sectionId];
        const type = section?.type;
        return section?.enabled === true && (type === 'hero' || type === 'image_banner');
      }).length
    : 0;
  const os2ProductSections = os2ProductTemplate
    ? os2ProductTemplate.order.filter((sectionId) => os2ProductTemplate.sections[sectionId]?.enabled).length
    : 0;
  return {
    hasOs2Document,
    os2Template,
    os2ProductTemplate,
    os2CollectionTemplate,
    os2CartTemplate,
    os2NotFoundTemplate,
    os2SearchTemplate,
    countEnabled,
    hasErrorsIn,
    os2Invalid,
    os2HasErrors,
    os2ProductHasErrors,
    os2ErrorCount,
    os2ActiveSections,
    os2HomeSections,
    os2ProductSections,
  };
}

export type Os2TemplateStats = ReturnType<typeof computeOs2TemplateStats>;
