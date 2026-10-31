import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Icon, IconButton, PageShell, SegmentedControl, Select, Skeleton } from '@/shared/ui';
import { DESKTOP_NAV_MEDIA_QUERY } from '@/shared/ui/responsive.constants';
import { useMediaQuery } from '@/shared/hooks';
import { useTheme } from '@/shared/theme';
import type { ThemeMode } from '@/shared/theme';
import { useTranslation } from '@/shared/i18n';
import { panelPath } from '@/shared/navigation';
import {
  DS_DEFAULT_SECTION,
  DS_LAB_STATE,
  DS_PREVIEW_FULL,
  DS_PREVIEW_PARAMS,
  DS_PREVIEW_WIDTHS,
  DS_SECTIONS,
  isDsSectionId,
  type DsSectionId,
} from './designSystemShowcase.constants';
import { DS_SECTION_COMPONENTS } from './designSystem/sectionRegistry';

const SECTION_PARAM = 'section';

export const DesignSystemShowcase: React.FC = () => {
  const { t } = useTranslation();
  const { themeMode, setThemeMode } = useTheme();
  const isDesktop = useMediaQuery(DESKTOP_NAV_MEDIA_QUERY);
  const [params, setParams] = useSearchParams();

  const requested = params.get(SECTION_PARAM);
  const activeSection: DsSectionId = isDsSectionId(requested) ? requested : DS_DEFAULT_SECTION;
  const selectSection = (id: DsSectionId) => setParams({ [SECTION_PARAM]: id }, { replace: true });
  const sectionLabel = (id: DsSectionId) => t(`designSystem.sections.${id}.label`);
  const Section = DS_SECTION_COMPONENTS[activeSection];

  // Banco de pruebas: el ancho se emula con un iframe porque los breakpoints responden al ancho de la ventana, no del contenedor.
  const [previewWidth, setPreviewWidth] = useState<string>(DS_PREVIEW_FULL);
  const [forceDisabled, setForceDisabled] = useState(false);
  const [loadedSrc, setLoadedSrc] = useState('');
  const isFramed = previewWidth !== DS_PREVIEW_FULL;
  const previewSrc = `${panelPath.designSystemPreview()}?${new URLSearchParams({
    [DS_PREVIEW_PARAMS.section]: activeSection,
    [DS_PREVIEW_PARAMS.disabled]: String(forceDisabled),
  }).toString()}`;

  const isFrameLoading = loadedSrc !== previewSrc;
  const widthOptions = [
    { value: DS_PREVIEW_FULL, label: t('designSystem.lab.widthFull') },
    ...DS_PREVIEW_WIDTHS.map((width) => ({ value: String(width), label: t('designSystem.lab.widthPx', { width }) })),
  ];
  const stateOptions = [
    { value: DS_LAB_STATE.normal, label: t('designSystem.lab.stateNormal') },
    { value: DS_LAB_STATE.disabled, label: t('designSystem.lab.stateDisabled') },
  ];
  const themeOptions: { value: ThemeMode; label: string }[] = [
    { value: 'light', label: t('designSystem.page.themeLight') },
    { value: 'dark', label: t('designSystem.page.themeDark') },
    { value: 'auto', label: t('designSystem.page.themeSystem') },
  ];
  const resetLab = () => {
    setPreviewWidth(DS_PREVIEW_FULL);
    setForceDisabled(false);
  };

  return (
    <PageShell
      title={t('designSystem.page.title')}
      description={t('designSystem.page.description')}
      actions={<SegmentedControl options={themeOptions} value={themeMode} onChange={setThemeMode} label={t('designSystem.page.themeLabel')} />}
    >
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>{t('designSystem.lab.title')}</CardTitle>
            <CardDescription>{t('designSystem.lab.description')}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-4">
            <SegmentedControl options={widthOptions} value={previewWidth} onChange={setPreviewWidth} label={t('designSystem.lab.widthLabel')} semantics="pressed" />
            <SegmentedControl
              options={stateOptions}
              value={forceDisabled ? DS_LAB_STATE.disabled : DS_LAB_STATE.normal}
              onChange={(value) => setForceDisabled(value === DS_LAB_STATE.disabled)}
              label={t('designSystem.lab.stateLabel')}
              semantics="pressed"
            />
            <IconButton aria-label={t('designSystem.lab.reset')} variant="outline" icon={<Icon name="RotateCcw" size={16} />} onClick={resetLab} />
          </CardContent>
        </Card>

        <div className="lg:grid lg:grid-cols-[14rem_minmax(0,1fr)] lg:items-start lg:gap-8">
          {isDesktop ? (
            <nav aria-label={t('designSystem.sections.navLabel')} className="sticky top-4 space-y-1">
              {DS_SECTIONS.map((section) => {
                const isActive = section.id === activeSection;
                return (
                  <button
                    key={section.id}
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => selectSection(section.id)}
                    className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] ${
                      isActive
                        ? 'bg-[var(--color-primary-subtle)] text-[var(--color-primary)]'
                        : 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-text)]'
                    }`}
                  >
                    <Icon name={section.icon} size={18} />
                    <span>{sectionLabel(section.id)}</span>
                  </button>
                );
              })}
            </nav>
          ) : (
            <div className="mb-6">
              <label htmlFor="ds-section-select" className="mb-1 block text-sm font-medium text-[var(--color-text)]">
                {t('designSystem.sections.navLabel')}
              </label>
              <Select
                id="ds-section-select"
                value={activeSection}
                onChange={(event) => {
                  const next = event.target.value;
                  if (isDsSectionId(next)) selectSection(next);
                }}
                options={DS_SECTIONS.map((section) => ({ value: section.id, label: sectionLabel(section.id) }))}
              />
            </div>
          )}

          <section aria-labelledby="ds-section-title" className="min-w-0 space-y-6">
            <div>
              <h2 id="ds-section-title" className="text-xl font-bold text-[var(--color-text)]">{sectionLabel(activeSection)}</h2>
              <p className="text-sm text-[var(--color-text-muted)]">{t(`designSystem.sections.${activeSection}.description`)}</p>
            </div>
            {isFramed ? (
              <div className="overflow-x-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-2">
                <div className="relative mx-auto" style={{ width: Number(previewWidth) }}>
                  <iframe
                    title={t('designSystem.lab.frameTitle', { width: previewWidth })}
                    src={previewSrc}
                    width={Number(previewWidth)}
                    onLoad={() => setLoadedSrc(previewSrc)}
                    aria-busy={isFrameLoading}
                    className="block h-[70vh] max-w-none rounded-lg border-0 bg-[var(--color-background)]"
                  />
                  {isFrameLoading && (
                    <div role="status" aria-busy="true" className="absolute inset-0 space-y-3 rounded-lg bg-[var(--color-background)] p-4">
                      <span className="sr-only">{t('common.loading')}</span>
                      <Skeleton className="h-8 w-1/2" />
                      <Skeleton className="h-32 w-full" />
                      <Skeleton className="h-32 w-full" />
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <fieldset disabled={forceDisabled} className="contents">
                <Section />
              </fieldset>
            )}
          </section>
        </div>
      </div>
    </PageShell>
  );
};
