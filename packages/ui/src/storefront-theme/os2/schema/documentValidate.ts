import { SECTION_SCHEMAS } from '../registry/schemas';
import type { AppearanceDocument } from './template';
import { validateTemplateDocument, type TemplateIssue, type ValidateTemplateOptions } from './validate';

export interface DocumentTemplateIssue extends TemplateIssue {
  /** Página del documento a la que pertenece la plantilla. */
  page: string;
}

/**
 * Valida todas las plantillas de un documento con el mismo catálogo de secciones. Devuelve la ruta completa
 * (`templates.home.sections.*`) para que el cliente y el mock puedan señalar el mismo campo.
 */
export const validateAppearanceDocumentTemplates = (
  document: AppearanceDocument,
  options: ValidateTemplateOptions = {},
): DocumentTemplateIssue[] =>
  Object.entries(document.templates).flatMap(([page, template]) =>
    validateTemplateDocument(template, SECTION_SCHEMAS, options).map((issue) => ({
      ...issue,
      page,
      path: `templates.${page}.${issue.path}`,
    })),
  );
