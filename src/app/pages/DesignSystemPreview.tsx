import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from '@/shared/i18n';
import { DS_DEFAULT_SECTION, DS_PREVIEW_PARAMS, isDsSectionId } from './designSystemShowcase.constants';
import { DS_SECTION_COMPONENTS } from './designSystem/sectionRegistry';

/**
 * Solo desarrollo. Muestra una sección del catálogo sin el marco del panel y sin sesión: es el contenido
 * del iframe del banco de pruebas, donde los breakpoints responden al ancho real del marco.
 * Usa los mismos componentes de producción; no hay copias para la demostración.
 */
export const DesignSystemPreview: React.FC = () => {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const requested = params.get(DS_PREVIEW_PARAMS.section);
  const Section = DS_SECTION_COMPONENTS[isDsSectionId(requested) ? requested : DS_DEFAULT_SECTION];
  const disabled = params.get(DS_PREVIEW_PARAMS.disabled) === 'true';

  return (
    <main className="min-h-screen bg-[var(--color-background)] p-4 text-[var(--color-text)]">
      <h1 className="sr-only">{t('designSystem.lab.previewTitle')}</h1>
      <fieldset disabled={disabled} className="contents">
        <Section />
      </fieldset>
    </main>
  );
};
