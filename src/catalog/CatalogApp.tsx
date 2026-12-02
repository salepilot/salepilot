import React from 'react';
import { BrowserRouter } from 'react-router-dom';
import { CatalogShell, type CatalogEntry, type CatalogLabels } from '@salepilot/ui/catalog';
import { AppProviders } from '@/app/providers';
import { useTheme } from '@/shared/theme';
import { useTranslation } from '@/shared/i18n';
import { DS_SECTIONS } from './designSystemShowcase.constants';
import { DS_SECTION_COMPONENTS } from './designSystem/sectionRegistry';

/** Galería del panel y la tienda: cada sección del catálogo es una entrada con sus componentes reales. */
const PanelCatalog: React.FC = () => {
  const { t } = useTranslation();
  const { themeMode, setThemeMode } = useTheme();

  const entries: CatalogEntry[] = DS_SECTIONS.map((section) => ({
    id: section.id,
    label: t(`designSystem.sections.${section.id}.label`),
    description: t(`designSystem.sections.${section.id}.description`),
    icon: section.icon,
    Component: DS_SECTION_COMPONENTS[section.id],
  }));

  const labels: CatalogLabels = {
    title: t('designSystem.page.title'),
    description: t('designSystem.page.description'),
    navLabel: t('designSystem.sections.navLabel'),
    themeLabel: t('designSystem.page.themeLabel'),
    themeLight: t('designSystem.page.themeLight'),
    themeDark: t('designSystem.page.themeDark'),
    themeSystem: t('designSystem.page.themeSystem'),
    labTitle: t('designSystem.lab.title'),
    labDescription: t('designSystem.lab.description'),
    widthLabel: t('designSystem.lab.widthLabel'),
    widthFull: t('designSystem.lab.widthFull'),
    widthPx: (width) => t('designSystem.lab.widthPx', { width }),
    stateLabel: t('designSystem.lab.stateLabel'),
    stateNormal: t('designSystem.lab.stateNormal'),
    stateDisabled: t('designSystem.lab.stateDisabled'),
    reset: t('designSystem.lab.reset'),
    frameTitle: (width) => t('designSystem.lab.frameTitle', { width }),
    previewTitle: t('designSystem.lab.previewTitle'),
    loading: t('common.loading'),
  };

  return <CatalogShell entries={entries} labels={labels} themeMode={themeMode} onThemeModeChange={setThemeMode} />;
};

export const CatalogApp: React.FC = () => (
  <AppProviders restoreSession={false}>
    <BrowserRouter>
      <PanelCatalog />
    </BrowserRouter>
  </AppProviders>
);
