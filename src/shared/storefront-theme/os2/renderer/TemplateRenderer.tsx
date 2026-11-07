/* eslint-disable react-hooks/refs -- el ref solo se conecta al <h1>; no se lee durante el render. */
import React from 'react';
import { resolveSectionBlocks, resolveSectionSettings } from '../schema/defaults';
import type { TemplateDocument } from '../schema/template';
import { SECTION_REGISTRY } from '../registry/sections';
import { SectionBoundary } from './SectionBoundary';
import type { StorefrontPageData, StorefrontRenderContext } from './types';

interface TemplateRendererProps {
  document: TemplateDocument;
  data: StorefrontPageData;
  context: StorefrontRenderContext;
  /** Tipo de sección que lleva el `h1` de la página (la portada usa `hero`; la ficha, `product_info`). */
  primarySectionType?: string;
  /** Título oculto cuando la plantilla no tiene la sección primaria encendida. */
  fallbackHeading?: string;
}

/**
 * Renderiza una plantilla JSON: recorre `order`, resuelve el schema de cada tipo, aplica valores por defecto,
 * agrupa los bloques y pinta la sección registrada. Una sección desconocida o rota se omite sin tumbar la página.
 */
export const TemplateRenderer: React.FC<TemplateRendererProps> = ({
  document,
  data,
  context,
  primarySectionType = 'hero',
  fallbackHeading,
}) => {
  const hasPrimary = document.order.some((sectionId) => {
    const section = document.sections[sectionId];
    return section?.enabled && section.type === primarySectionType;
  });

  return (
    <>
      {!hasPrimary && (
        <h1 ref={context.titleRef} tabIndex={-1} className="sr-only outline-none">
          {fallbackHeading ?? context.businessName}
        </h1>
      )}
      {document.order.map((sectionId) => {
        const section = document.sections[sectionId];
        if (!section?.enabled) return null;
        const entry = SECTION_REGISTRY[section.type];
        if (!entry) return null;

        const settings = resolveSectionSettings(entry.schema, section.settings);
        const blocks = resolveSectionBlocks(entry.schema, section);
        const Component = entry.Component;

        return (
          <SectionBoundary key={sectionId}>
            <Component
              sectionId={sectionId}
              settings={settings}
              blocks={blocks}
              data={data}
              context={context}
              headingLevel={section.type === primarySectionType ? 1 : 2}
            />
          </SectionBoundary>
        );
      })}
    </>
  );
};
