import { CatalogShell, type CatalogEntry, type CatalogLabels } from '@salepilot/ui/catalog';
import { EmptyState, Icon, PageHeader } from '@salepilot/ui';
import { useSession } from '@/features/auth';
import { usePageTitle } from '@/shared/hooks';
import { t } from '@/shared/i18n';
import { useTheme } from '@/shared/theme';
import { ActionsSection } from '../sections/ActionsSection';
import { DataSection } from '../sections/DataSection';
import { FeedbackSection } from '../sections/FeedbackSection';
import { FormsSection } from '../sections/FormsSection';
import { NavigationSection } from '../sections/NavigationSection';
import { LAB_SECTION_ICONS, type LabSectionId } from '../uilab.constants';

/** Textos de cada entrada (claves explícitas: el catálogo está tipado y una clave inexistente no compila). */
const SECTION_COPY: Record<LabSectionId, { label: string; description: string }> = {
  actions: { label: t('uiLab.sections.actions.label'), description: t('uiLab.sections.actions.description') },
  forms: { label: t('uiLab.sections.forms.label'), description: t('uiLab.sections.forms.description') },
  data: { label: t('uiLab.sections.data.label'), description: t('uiLab.sections.data.description') },
  navigation: { label: t('uiLab.sections.navigation.label'), description: t('uiLab.sections.navigation.description') },
  feedback: { label: t('uiLab.sections.feedback.label'), description: t('uiLab.sections.feedback.description') },
};

const SECTION_COMPONENTS: Record<LabSectionId, () => React.ReactElement> = {
  actions: ActionsSection,
  forms: FormsSection,
  data: DataSection,
  navigation: NavigationSection,
  feedback: FeedbackSection,
};

const ENTRIES: readonly CatalogEntry[] = (Object.keys(SECTION_COPY) as LabSectionId[]).map((id) => ({
  id,
  label: SECTION_COPY[id].label,
  description: SECTION_COPY[id].description,
  icon: LAB_SECTION_ICONS[id],
  Component: SECTION_COMPONENTS[id],
}));

const LABELS: CatalogLabels = {
  title: t('routeTitles.uiLab'),
  description: t('uiLab.subtitle'),
  navLabel: t('uiLab.navLabel'),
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
 * Laboratorio UI del Control Plane (patrón 1F «catálogo», cascarón común de `@salepilot/ui/catalog`): los componentes
 * reales de `apps/admin` y del paquete compartido, por sección, con banco de pruebas de ancho y estado deshabilitado.
 * Es de solo lectura: exige `uilab:read` y no llama a ninguna operación del API.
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
      <CatalogShell entries={ENTRIES} labels={LABELS} themeMode={themeMode} onThemeModeChange={setThemeMode} variant="embedded" />
    </div>
  );
};

export default UiLabPage;
