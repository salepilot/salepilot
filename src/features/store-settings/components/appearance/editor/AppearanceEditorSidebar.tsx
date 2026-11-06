import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertBanner, Button, Dialog, ErrorState, Icon, Tabs, type TabItem } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { STOREFRONT_LAYOUTS, createAppearanceForLayout, createAppearanceForTemplate, type StoreSectionKey } from '@/shared/storefront-theme';
import type { StoreSettings } from '../../../api/useStoreSettings';
import type { AppearanceImagesState } from '../../../hooks/useAppearanceImages';
import { useAppearanceValue, type SettingsForm } from '../../../hooks/useAppearanceValue';
import { isSameAppearance } from '../../../model/appearanceForm';
import { ColorFields } from '../ColorFields';
import { ContentFields, type ContentSection } from '../ContentFields';
import { GlobalFields } from '../GlobalFields';
import { DENSITY_LABELS, FontFields, RADIUS_LABELS, ShapeFields } from '../FontAndShapeFields';
import { ImageFields } from '../ImageFields';
import { SectionToggles } from '../SectionToggles';
import { TemplatePicker } from '../TemplatePicker';
import { SettingsDisclosure } from '../../SettingsDisclosure';
import { AppearanceStarterBand } from './AppearanceStarterBand';
import { tourTarget, TOUR_TARGETS } from '../../../model/appearanceTour.constants';

/** Separa los valores resumidos de una fila (no es texto de la interfaz). */
const SUMMARY_SEPARATOR = ' · ';
const SWATCH = 'h-5 w-5 rounded-full border border-[var(--color-border)]';
const PANEL_PARAM = 'panel';
const PANELS = { design: 'design', content: 'content', global: 'global' } as const;
type Panel = (typeof PANELS)[keyof typeof PANELS];

/** Secciones del inicio que tienen textos o imágenes propios; el resto solo se activa y se ordena. */
const CONTENT_SECTIONS: readonly ContentSection[] = ['hero', 'banners', 'story', 'how_it_works', 'testimonials', 'partners', 'faq'];
type DesignRow = 'template' | 'colors' | 'font' | 'shape' | 'logo';
const SECTION_IMAGE = { hero: ['hero'], banners: [], story: ['story'], how_it_works: [], testimonials: [], partners: [], faq: [] } as const;

interface AppearanceEditorSidebarProps {
  form: SettingsForm;
  images: AppearanceImagesState;
  canEdit: boolean;
  /** Lo que ve hoy el público: sirve para «Volver a la versión publicada». */
  publishedAppearance: StoreSettings['publishedAppearance'];
  /** Error de guardado o de publicación ya traducido y con su reintento. */
  errorNotice?: React.ReactNode;
  /** Abre las sugerencias con IA; con texto, las pide de inmediato. */
  onAiStart: (prompt?: string) => void;
}

const isContentSection = (key: StoreSectionKey): key is ContentSection => CONTENT_SECTIONS.some((candidate) => candidate === key);

type PendingReset = 'template' | 'published' | null;

/**
 * Controles del editor en dos grupos: «Diseño» (cómo se ve) y «Contenido» (qué dice, sección por sección).
 * Todo se edita en memoria y la vista previa responde al instante; nada viaja al servidor hasta pulsar «Guardar».
 * El estado (sin guardar, sin publicar) lo comunica solo la cabecera del editor.
 */
export const AppearanceEditorSidebar: React.FC<AppearanceEditorSidebarProps> = ({
  form,
  images,
  canEdit,
  publishedAppearance,
  errorNotice,
  onAiStart,
}) => {
  const { t } = useTranslation();
  const { appearance, update, errors } = useAppearanceValue(form);
  const [searchParams, setSearchParams] = useSearchParams();
  const [pendingReset, setPendingReset] = useState<PendingReset>(null);
  const [openRow, setOpenRow] = useState<DesignRow | null>(null);
  const [starterDismissed, setStarterDismissed] = useState(false);
  // La banda de arranque solo se ofrece mientras el borrador sigue como se abrió el editor.
  const [initialAppearance] = useState(appearance);

  const panelParam = searchParams.get(PANEL_PARAM);
  const activePanel: Panel = panelParam === PANELS.content ? PANELS.content : panelParam === PANELS.global ? PANELS.global : PANELS.design;
  const goToPanel = (panel: Panel) =>
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        if (panel === PANELS.design) next.delete(PANEL_PARAM);
        else next.set(PANEL_PARAM, panel);
        return next;
      },
      { replace: true },
    );

  const showStarter = canEdit && !starterDismissed && activePanel === PANELS.design && isSameAppearance(appearance, initialAppearance);
  const matchesPublished = isSameAppearance(appearance, publishedAppearance);
  const hasDesignErrors = Boolean(errors?.colors || errors?.logo);
  const hasContentErrors = Boolean(
    errors?.sections || errors?.partners || errors?.banners || (errors?.content && Object.keys(errors.content).some((key) => key !== 'announcement')) || errors?.hero || errors?.story,
  );
  const hasGlobalErrors = Boolean(errors?.content?.announcement);

  const confirmReset = () => {
    images.reset();
    update(
      pendingReset === 'published'
        ? publishedAppearance
        : appearance.layoutId
          ? createAppearanceForLayout(appearance.layoutId)
          : createAppearanceForTemplate(appearance.templateId),
    );
    setPendingReset(null);
  };

  const tabLabel = (label: string, hasErrors: boolean) => (
    <span className="inline-flex items-center gap-1.5">
      {label}
      {hasErrors && (
        <>
          <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[var(--color-danger)]" />
          <span className="sr-only">{t('storeSettings.appearanceEditor.tabHasErrors')}</span>
        </>
      )}
    </span>
  );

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

  const templateName = t(`storeSettings.appearanceTemplate.${appearance.layoutId ?? appearance.templateId}Name`);
  const fontName = t(`storeSettings.appearanceFonts.${appearance.fontPairId}Name`);
  const designRows: { id: DesignRow; title: string; summary: React.ReactNode; hasErrors: boolean; content: React.ReactNode }[] = [
    {
      id: 'template',
      title: t('storeSettings.appearanceTemplate.legend'),
      summary: templateName,
      hasErrors: false,
      content: <TemplatePicker form={form} />,
    },
    {
      id: 'colors',
      title: t('storeSettings.appearanceColors.title'),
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
      content: <ColorFields form={form} hideHeading />,
    },
    {
      id: 'font',
      title: t('storeSettings.appearanceFonts.legend'),
      summary: fontName,
      hasErrors: false,
      content: <FontFields form={form} />,
    },
    {
      id: 'shape',
      title: t('storeSettings.appearanceShape.title'),
      summary: <span className="truncate">{[t(RADIUS_LABELS[appearance.radius]), t(DENSITY_LABELS[appearance.density])].join(SUMMARY_SEPARATOR)}</span>,
      hasErrors: false,
      content: <ShapeFields form={form} />,
    },
    {
      id: 'logo',
      title: t('storeSettings.appearanceImages.logo'),
      summary: appearance.logo ? t('storeSettings.appearanceImages.summarySet') : t('storeSettings.appearanceImages.summaryNone'),
      hasErrors: Boolean(errors?.logo),
      content: <ImageFields form={form} images={images} only={['logo']} />,
    },
  ];

  const tabItems: TabItem[] = [
    {
      id: PANELS.design,
      label: tabLabel(t('storeSettings.appearanceEditor.tabDesign'), hasDesignErrors),
      icon: <Icon name="Palette" size={16} />,
      content: (
        <div className="pt-2">
          {designRows.map((row) => (
            <SettingsDisclosure
              key={row.id}
              title={row.title}
              summary={row.summary}
              isOpen={openRow === row.id || row.hasErrors}
              onToggle={() => setOpenRow(openRow === row.id ? null : row.id)}
              hasErrors={row.hasErrors}
              errorLabel={t('storeSettings.appearanceEditor.tabHasErrors')}
            >
              <div className="[&_legend]:sr-only">{row.content}</div>
            </SettingsDisclosure>
          ))}
        </div>
      ),
    },
    {
      id: PANELS.content,
      label: tabLabel(t('storeSettings.appearanceEditor.tabContent'), hasContentErrors),
      icon: <Icon name="LayoutList" size={16} />,
      content: (
        <div className="pt-4">
          <SectionToggles form={form} canEdit={canEdit} renderDetails={sectionDetails} />
        </div>
      ),
    },
    {
      id: PANELS.global,
      label: tabLabel(t('storeSettings.appearanceGlobal.title'), hasGlobalErrors),
      icon: <Icon name="Globe" size={16} />,
      content: <GlobalFields form={form} />,
    },
  ];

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

      {showStarter && <AppearanceStarterBand onPick={(prompt) => onAiStart(prompt)} onWrite={() => onAiStart()} onDismiss={() => setStarterDismissed(true)} />}

      <div {...tourTarget(TOUR_TARGETS.tabs)}>
      <Tabs items={tabItems} activeTabId={activePanel} onChange={(id) => goToPanel(id === PANELS.content ? PANELS.content : id === PANELS.global ? PANELS.global : PANELS.design)} />
      </div>

      <div className="flex flex-wrap gap-2 border-t border-[var(--color-border-subtle)] pt-4">
        <Button type="button" size="sm" variant="outline" disabled={matchesPublished} onClick={() => setPendingReset('published')}>
          <Icon name="History" size={14} />
          <span>{t('storeSettings.appearance.revertToPublished')}</span>
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={() => setPendingReset('template')}>
          <Icon name="RotateCcw" size={14} />
          <span>{t('storeSettings.appearance.reset')}</span>
        </Button>
      </div>

      <Dialog
        isOpen={pendingReset !== null}
        onClose={() => setPendingReset(null)}
        title={pendingReset === 'published' ? t('storeSettings.appearance.revertTitle') : t('storeSettings.appearance.resetTitle')}
        description={pendingReset === 'published' ? t('storeSettings.appearance.revertMessage') : t('storeSettings.appearance.resetMessage')}
        maxWidth="sm"
        dismissible={false}
      >
        <div className="flex gap-2 pt-2">
          <Button type="button" variant="danger" className="flex-1" onClick={confirmReset}>
            <Icon name={pendingReset === 'published' ? 'History' : 'RotateCcw'} size={16} />
            <span>{pendingReset === 'published' ? t('storeSettings.appearance.revertConfirm') : t('storeSettings.appearance.resetConfirm')}</span>
          </Button>
          <Button type="button" variant="secondary" className="flex-1" onClick={() => setPendingReset(null)}>
            <Icon name="X" size={16} />
            <span>{t('storeSettings.appearance.cancel')}</span>
          </Button>
        </div>
      </Dialog>
    </div>
  );
};
