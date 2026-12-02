import { CatalogShell, type CatalogLabels } from '@salepilot/ui/catalog';
import { EmptyState, Icon, PageHeader } from '@salepilot/ui';
import { useSession } from '@/features/auth';
import { usePageTitle } from '@/shared/hooks';
import { t } from '@/shared/i18n';
import { useTheme } from '@/shared/theme';
import { LAB_ENTRIES, LAB_GROUPS } from '../uilab.registry';

const LABELS: CatalogLabels = {
  title: t('routeTitles.uiLab'),
  description: t('uiLab.subtitle'),
  navLabel: t('uiLab.navLabel'),
  searchLabel: t('uiLab.search.label'),
  searchPlaceholder: t('uiLab.search.placeholder'),
  noResults: t('uiLab.search.noResults'),
  countLabel: (count) => t('uiLab.search.count', { count }),
  themeLabel: t('account.themeLabel'),
  themeLight: t('account.themeLight'),
  themeDark: t('account.themeDark'),
  themeSystem: t('account.themeAuto'),
  labTitle: t('uiLab.lab.title'),
  labDescription: t('uiLab.lab.description'),
  widthLabel: t('uiLab.lab.widthLabel'),
  widthFull: t('uiLab.lab.widthFull'),
  widthPx: (px) => t('uiLab.bench.widthOption', { px }),
  stateLabel: t('uiLab.lab.stateLabel'),
  stateNormal: t('uiLab.lab.stateNormal'),
  stateDisabled: t('uiLab.lab.stateDisabled'),
  reset: t('uiLab.lab.reset'),
  loading: t('common.loading'),
};

/**
 * Laboratorio UI del Control Plane (patrón 1F «catálogo», cascarón común de `@salepilot/ui/catalog`): una entrada por
 * componente de `packages/ui` y de `apps/admin`, agrupada por capa de Atomic Design, con el componente real, sus variantes y
 * estados, banco de pruebas de ancho y estado deshabilitado. Es de solo lectura: exige `uilab:read` y no llama al API.
 */
const UiLabPage = () => {
  usePageTitle('routeTitles.uiLab');
  const { can } = useSession();
  const { themeMode, setThemeMode } = useTheme();

  if (!can('uilab:read')) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t('routeTitles.uiLab')} description={t('uiLab.subtitle')} />
        <EmptyState title={t('uiLab.forbiddenTitle')} description={t('forbidden.body')} icon={<Icon name="Lock" size="lg" />} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('routeTitles.uiLab')} description={t('uiLab.subtitle')} />
      <CatalogShell entries={LAB_ENTRIES} groups={LAB_GROUPS} labels={LABELS} themeMode={themeMode} onThemeModeChange={setThemeMode} variant="embedded" />
    </div>
  );
};

export default UiLabPage;
