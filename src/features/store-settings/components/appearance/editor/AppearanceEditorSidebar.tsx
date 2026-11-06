import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertBanner, Button, ErrorState, Icon, Switch } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { STOREFRONT_LAYOUTS, type StoreSectionKey } from '@/shared/storefront-theme';
import type { AppearanceImagesState } from '../../../hooks/useAppearanceImages';
import { useAppearanceValue, type SettingsForm } from '../../../hooks/useAppearanceValue';
import { isSameAppearance } from '../../../model/appearanceForm';
import { TASK_PARAM, parseTask, type TaskId } from '../../../model/appearanceTasks.constants';
import { ColorFields } from '../ColorFields';
import { ContentFields, type ContentSection } from '../ContentFields';
import { GlobalFields } from '../GlobalFields';
import { DENSITY_LABELS, FontFields, RADIUS_LABELS, ShapeFields } from '../FontAndShapeFields';
import { ImageFields } from '../ImageFields';
import { SectionToggles } from '../SectionToggles';
import { TemplatePicker } from '../TemplatePicker';
import { AppearanceStarterBand } from './AppearanceStarterBand';
import { AppearanceTaskList, type AppearancePublishControls, type AppearanceTaskState } from './AppearanceTaskList';
import { AppearanceTaskPanel } from './AppearanceTaskPanel';

/** Separa los valores resumidos de una fila (no es texto de la interfaz). */
const SUMMARY_SEPARATOR = ' · ';
const SWATCH = 'h-4 w-4 shrink-0 rounded-full border border-[var(--color-border)]';
const ANNOUNCEMENT_PREVIEW_CHARS = 40;

/** Secciones del inicio que tienen textos o imágenes propios; el resto solo se activa y se ordena. */
const CONTENT_SECTIONS: readonly ContentSection[] = ['hero', 'banners', 'story', 'how_it_works', 'testimonials', 'partners', 'faq'];
/** Secciones cuyo contenido se edita en la tarea «Portada y banners». */
const HOME_SECTIONS: readonly StoreSectionKey[] = ['hero', 'banners'];
const SECTION_IMAGE = { hero: ['hero'], banners: [], story: ['story'], how_it_works: [], testimonials: [], partners: [], faq: [] } as const;

interface AppearanceEditorSidebarProps {
  form: SettingsForm;
  images: AppearanceImagesState;
  canEdit: boolean;
  /** Error de guardado o de publicación ya traducido y con su reintento. */
  errorNotice?: React.ReactNode;
  /** Abre las sugerencias con IA; con texto, las pide de inmediato. */
  onAiStart: (prompt?: string) => void;
  /** Guardar y publicar: dos pasos distintos. */
  publish: AppearancePublishControls;
  /** Solo por debajo de lg: abre la hoja con la vista previa. */
  onPreview?: () => void;
}

const isContentSection = (key: StoreSectionKey): key is ContentSection => CONTENT_SECTIONS.some((candidate) => candidate === key);

/**
 * Panel de tareas del editor. La lista agrupa por objetivo («Cómo se ve», «Qué dice», «Cómo se compra») y cada tarea
 * se abre en un panel enfocado y ancho, con la vista previa en vivo al lado. La tarea abierta vive en la URL (`?task=`).
 * Todo se edita en memoria; nada viaja al servidor hasta pulsar «Guardar».
 */
export const AppearanceEditorSidebar: React.FC<AppearanceEditorSidebarProps> = ({
  form,
  images,
  canEdit,
  errorNotice,
  onAiStart,
  publish,
  onPreview,
}) => {
  const { t } = useTranslation();
  const { appearance, update, errors } = useAppearanceValue(form);
  const [searchParams, setSearchParams] = useSearchParams();
  const [starterDismissed, setStarterDismissed] = useState(false);
  const [visited, setVisited] = useState<ReadonlySet<TaskId>>(() => new Set());
  // La banda de ideas solo se ofrece mientras el borrador sigue como se abrió el editor.
  const [initialAppearance] = useState(appearance);

  const openTask = parseTask(searchParams.get(TASK_PARAM));
  const goToTask = (task: TaskId | null) => {
    if (task) setVisited((previous) => new Set([...previous, task]));
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        if (task) next.set(TASK_PARAM, task);
        else next.delete(TASK_PARAM);
        return next;
      },
      { replace: true },
    );
  };

  const showStarter = canEdit && !starterDismissed && isSameAppearance(appearance, initialAppearance);

  const sectionDetails = (key: StoreSectionKey): React.ReactNode => {
    if (!isContentSection(key)) return null;
    return (
      <>
        <ContentFields form={form} section={key} />
        {SECTION_IMAGE[key].length > 0 &&
          !(key === 'hero' && appearance.layoutId && STOREFRONT_LAYOUTS[appearance.layoutId].heroUsesProductImage) &&
          <ImageFields form={form} images={images} only={SECTION_IMAGE[key]} />}
      </>
    );
  };

  const banners = appearance.sections.find((section) => section.key === 'banners');
  const setBannersEnabled = (enabled: boolean) =>
    update({ ...appearance, sections: appearance.sections.map((section) => (section.key === 'banners' ? { ...section, enabled } : section)) });
  const announcement = appearance.content.announcement ?? '';
  const activeSections = appearance.sections.filter((section) => section.enabled).length;

  const templateName = t(`storeSettings.appearanceTemplate.${appearance.layoutId ?? appearance.templateId}Name`);
  const fontName = t(`storeSettings.appearanceFonts.${appearance.fontPairId}Name`);
  const hasContentErrors = Boolean(
    errors?.sections || errors?.partners || (errors?.content && Object.keys(errors.content).some((key) => key !== 'announcement')) || errors?.story,
  );

  const states: Record<TaskId, AppearanceTaskState> = {
    template: { summary: <span className="truncate">{templateName}</span>, hasErrors: false, visited: visited.has('template') },
    colors: {
      summary: (
        <>
          <span aria-hidden="true" className="flex items-center gap-1">
            <span className={SWATCH} style={{ backgroundColor: appearance.colors.primary }} />
            {appearance.colors.accent && <span className={SWATCH} style={{ backgroundColor: appearance.colors.accent }} />}
          </span>
          <span className="truncate">{appearance.colors.primary}</span>
        </>
      ),
      hasErrors: Boolean(errors?.colors),
      visited: visited.has('colors'),
    },
    type: {
      summary: <span className="truncate">{[fontName, t(RADIUS_LABELS[appearance.radius]), t(DENSITY_LABELS[appearance.density])].join(SUMMARY_SEPARATOR)}</span>,
      hasErrors: false,
      visited: visited.has('type'),
    },
    logo: {
      summary: <span className="truncate">{t(appearance.logo ? 'storeSettings.appearanceImages.summarySet' : 'storeSettings.appearanceImages.summaryNone')}</span>,
      hasErrors: Boolean(errors?.logo),
      visited: visited.has('logo'),
    },
    home: {
      summary: <span className="truncate">{t(banners?.enabled ? 'storeSettings.appearanceTasks.bannersOn' : 'storeSettings.appearanceTasks.bannersOff')}</span>,
      hasErrors: Boolean(errors?.hero || errors?.banners),
      visited: visited.has('home'),
    },
    announcement: {
      summary: (
        <span className="truncate">
          {announcement === '' ? t('storeSettings.appearanceTasks.announcementNone') : announcement.slice(0, ANNOUNCEMENT_PREVIEW_CHARS)}
        </span>
      ),
      hasErrors: Boolean(errors?.content?.announcement),
      visited: visited.has('announcement'),
    },
    sections: {
      summary: <span className="truncate">{t('storeSettings.appearanceTasks.sectionsActive', { count: activeSections })}</span>,
      hasErrors: hasContentErrors,
      visited: visited.has('sections'),
    },
    purchase: {
      summary: <span className="truncate">{t('storeSettings.appearanceTasks.purchaseSummary')}</span>,
      hasErrors: false,
      visited: visited.has('purchase'),
    },
  };

  const aiButton = (promptKey: 'storeSettings.appearanceTasks.aiHomePrompt' | 'storeSettings.appearanceTasks.aiSectionsPrompt') =>
    canEdit && (
      <Button type="button" size="sm" variant="outline" onClick={() => onAiStart(t(promptKey))}>
        <Icon name="Sparkles" size={14} />
        <span>{t('storeSettings.appearanceTasks.aiIdeas')}</span>
      </Button>
    );

  const taskBody = (task: TaskId): React.ReactNode => {
    switch (task) {
      case 'template':
        return <div className="[&_legend]:sr-only"><TemplatePicker form={form} /></div>;
      case 'colors':
        return <ColorFields form={form} hideHeading />;
      case 'type':
        return (
          <div className="space-y-6 [&_legend]:text-sm [&_legend]:font-semibold">
            <FontFields form={form} />
            <ShapeFields form={form} />
          </div>
        );
      case 'logo':
        return <ImageFields form={form} images={images} only={['logo']} />;
      case 'home':
        return (
          <>
            {aiButton('storeSettings.appearanceTasks.aiHomePrompt')}
            {sectionDetails('hero')}
            {banners && (
              <div className="space-y-3 border-t border-[var(--color-border-subtle)] pt-4">
                <Switch
                  label={t('storeSettings.appearanceSections.banners')}
                  checked={banners.enabled}
                  onChange={(event) => setBannersEnabled(event.target.checked)}
                />
                {banners.enabled && sectionDetails('banners')}
              </div>
            )}
          </>
        );
      case 'announcement':
        return <GlobalFields form={form} part="announcement" />;
      case 'sections':
        return (
          <>
            {aiButton('storeSettings.appearanceTasks.aiSectionsPrompt')}
            <SectionToggles form={form} canEdit={canEdit} renderDetails={(key) => (HOME_SECTIONS.includes(key) ? null : sectionDetails(key))} />
          </>
        );
      case 'purchase':
        return <GlobalFields form={form} part="purchase" />;
    }
  };

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <h2 className="sr-only">{t('storeSettings.appearanceEditor.settingsTitle')}</h2>

      {!canEdit && <AlertBanner variant="warning" title={t('storeSettings.appearanceEditor.readOnly')} />}

      {errorNotice}

      {images.uploadError && (
        <ErrorState
          title={t('storeSettings.appearance.uploadError')}
          message={t('storeSettings.appearance.uploadErrorMessage')}
          error={images.uploadError}
        />
      )}

      {openTask ? (
        <AppearanceTaskPanel task={openTask} onClose={() => goToTask(null)} {...(onPreview ? { onPreview } : {})}>
          <fieldset disabled={!canEdit} className="min-w-0 space-y-4">
            {taskBody(openTask)}
          </fieldset>
        </AppearanceTaskPanel>
      ) : (
        <>
          <AppearanceTaskList
            states={states}
            onOpen={goToTask}
            canEdit={canEdit}
            publish={publish}
            starter={
              showStarter ? (
                <AppearanceStarterBand onPick={(prompt) => onAiStart(prompt)} onWrite={() => onAiStart()} onDismiss={() => setStarterDismissed(true)} />
              ) : null
            }
          />
        </>
      )}
    </div>
  );
};
