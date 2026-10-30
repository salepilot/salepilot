import React, { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from '@/shared/i18n';
import { hideDevPanelTrigger } from '@/shared/config/devPanel';
import { DS_PREVIEW_PARAMS, DS_TAB_IDS } from './designSystemShowcase.constants';
import { DesignSystemAtomsTab } from './designSystem/DesignSystemAtomsTab';
import { DesignSystemMoleculesTab } from './designSystem/DesignSystemMoleculesTab';
import { DesignSystemCommerceTab } from './designSystem/DesignSystemCommerceTab';
import { DesignSystemInventoryTab } from './designSystem/DesignSystemInventoryTab';
import { DesignSystemOrganismsTab } from './designSystem/DesignSystemOrganismsTab';

const TAB_COMPONENTS: Record<string, React.FC> = {
  [DS_TAB_IDS.atoms]: DesignSystemAtomsTab,
  [DS_TAB_IDS.molecules]: DesignSystemMoleculesTab,
  [DS_TAB_IDS.commerce]: DesignSystemCommerceTab,
  [DS_TAB_IDS.organisms]: DesignSystemOrganismsTab,
  [DS_TAB_IDS.inventory]: DesignSystemInventoryTab,
};

/**
 * Solo desarrollo. Muestra una pestaña del catálogo sin el marco del panel y sin sesión: es el contenido
 * del iframe del banco de pruebas, donde los breakpoints responden al ancho real del marco.
 * Usa los mismos componentes de producción; no hay copias para la demostración.
 */
export const DesignSystemPreview: React.FC = () => {
  const { t } = useTranslation();
  // El iframe también arranca el mock: sin esto el disparador flotante taparía lo que se mide.
  useEffect(() => hideDevPanelTrigger(), []);
  const [params] = useSearchParams();
  const Tab = TAB_COMPONENTS[params.get(DS_PREVIEW_PARAMS.tab) ?? ''] ?? DesignSystemAtomsTab;
  const disabled = params.get(DS_PREVIEW_PARAMS.disabled) === 'true';

  return (
    <main className="min-h-screen bg-[var(--color-background)] p-4 text-[var(--color-text)]">
      <h1 className="sr-only">{t('designSystem.lab.previewTitle')}</h1>
      <fieldset disabled={disabled} className="contents">
        <Tab />
      </fieldset>
    </main>
  );
};
