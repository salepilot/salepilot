import React, { useState } from 'react';
import {
  AuthCardHeader,
  BackButton,
  Badge,
  Button,
  DetailHeader,
  DetailStateView,
  EditorLoadError,
  DraftVersionsSheet,
  EditorShell,
  EditorTour,
  EditorTaskPanel,
  EditorSkeleton,
  EditorWorkspace,
  FilterSheet,
  Icon,
  Input,
  ListToolbar,
  PageHeader,
  Pagination,
  SectionHeader,
  Select,
  Tabs,
  ViewModeToggle,
  useToast,
} from '@/shared/ui';
import type { ListViewMode } from '@/shared/ui';
import { Accordion } from '@/shared/ui/organisms/Accordion';
import { useGridDensity } from '@/shared/hooks';
import { panelPath } from '@/shared/navigation';
import { useTranslation } from '@/shared/i18n';
import { DS_LAYERS } from '../../designSystemShowcase.constants';
import { DS_SAMPLE_FILTER_VALUES, DS_SAMPLE_TAB_IDS } from '../organismSamples.constants';
import { DsBlock, DsSample } from '../DsBlock';

/** Id de la tarea y de la versión de muestra del editor (no son texto de la interfaz). */
const DS_SAMPLE_EDITOR_ID = 'sample';

/** Ids de las dos filas de muestra del acordeón (no son texto de la interfaz). */
const DS_SAMPLE_ACCORDION_IDS = { first: 'first', second: 'second' } as const;

/** Dónde estoy y cómo me muevo: encabezados, barra de listado, paginación y pestañas. */

export const NavigationSection: React.FC = () => {
  const { t } = useTranslation();
  const { showInfo } = useToast();
  const [currentPage, setCurrentPage] = useState(1);
  const [listMode, setListMode] = useState<ListViewMode>('cards');
  const density = useGridDensity('showcase');
  const [editorPreviewOpen, setEditorPreviewOpen] = useState(false);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [sampleFilterOn, setSampleFilterOn] = useState(false);

  return (
    <div className="space-y-6">
      <DsBlock title={t('designSystem.blocks.headers')} description={t('designSystem.blocks.headersDescription')} layers={[DS_LAYERS.molecule]}>
        <DsSample title={t('designSystem.molecules.pageHeader')} description={t('designSystem.molecules.pageHeaderDescription')}>
          <PageHeader
            headingLevel="h5"
            title={t('designSystem.molecules.pageHeaderTitle')}
            description={t('designSystem.molecules.pageHeaderSubtitle')}
            actions={
              <Button variant="primary" size="md" onClick={() => showInfo(t('designSystem.molecules.detailHeaderToast'))}>
                <Icon name="Plus" size={16} /> <span>{t('designSystem.molecules.pageHeaderAction')}</span>
              </Button>
            }
          />
        </DsSample>
        <DsSample title={t('designSystem.molecules.detailHeader')} description={t('designSystem.molecules.detailHeaderDescription')}>
          <DetailHeader
            headingLevel="h5"
            title={t('designSystem.molecules.detailHeaderTitle')}
            backFallback={panelPath.designSystem()}
            backLabel={t('designSystem.molecules.detailHeaderBack')}
            badges={<Badge variant="success">{t('designSystem.molecules.detailHeaderBadge')}</Badge>}
            subtitle={t('designSystem.molecules.detailHeaderSubtitle')}
            actions={
              <Button variant="primary" size="md" onClick={() => showInfo(t('designSystem.molecules.detailHeaderToast'))}>
                <Icon name="Pencil" size={16} /> <span>{t('designSystem.molecules.detailHeaderAction')}</span>
              </Button>
            }
          />
        </DsSample>
        <DsSample title={t('designSystem.molecules.detailState')} description={t('designSystem.molecules.detailStateDescription')}>
          <div className="space-y-6">
            <DetailStateView
              headingLevel="h5"
              state="error"
              title={t('designSystem.molecules.detailStateErrorTitle')}
              message={t('designSystem.molecules.detailStateErrorMessage')}
              backFallback={panelPath.designSystem()}
              backLabel={t('designSystem.molecules.detailHeaderBack')}
              onRetry={() => showInfo(t('designSystem.molecules.detailHeaderToast'))}
            />
            <DetailStateView
              headingLevel="h5"
              state="notFound"
              title={t('designSystem.molecules.detailStateNotFoundTitle')}
              message={t('designSystem.molecules.detailStateNotFoundMessage')}
              backFallback={panelPath.designSystem()}
              backLabel={t('designSystem.molecules.detailHeaderBack')}
            />
            <DetailStateView
              headingLevel="h5"
              state="forbidden"
              title={t('designSystem.molecules.detailStateForbiddenTitle')}
              message={t('designSystem.molecules.detailStateForbiddenMessage')}
              backFallback={panelPath.designSystem()}
              backLabel={t('designSystem.molecules.detailHeaderBack')}
            />
          </div>
        </DsSample>
        <DsSample title={t('designSystem.molecules.authCardHeader')} description={t('designSystem.molecules.authCardHeaderDescription')}>
          <AuthCardHeader
            progress={t('designSystem.molecules.authCardHeaderProgress')}
            title={t('designSystem.molecules.authCardHeaderTitle')}
            subtitle={t('designSystem.molecules.authCardHeaderSubtitle')}
          />
        </DsSample>
        <DsSample title={t('designSystem.molecules.sectionHeader')}>
          <SectionHeader
            title={t('designSystem.molecules.sectionTitle')}
            description={t('designSystem.molecules.sectionDescription')}
            actions={<Badge variant="info" size="sm">{t('designSystem.molecules.sectionBadge')}</Badge>}
          />
        </DsSample>
        <DsSample title={t('designSystem.samples.molecules.backButton')}>
          <BackButton fallback={panelPath.designSystem()} label={t('designSystem.samples.molecules.backLabel')} />
        </DsSample>
      </DsBlock>

      <DsBlock title={t('designSystem.blocks.editor')} description={t('designSystem.blocks.editorDescription')} layers={[DS_LAYERS.template]}>
        <DsSample title={t('designSystem.blocks.editorSampleTitle')}>
          <div className="h-[28rem] overflow-hidden rounded-xl border border-[var(--color-border)]">
            <EditorShell
              contained
              title={t('designSystem.blocks.editorSampleTitle')}
              backFallback={panelPath.designSystem()}
              backLabel={t('designSystem.blocks.editorSampleBack')}
            >
              <EditorWorkspace
                panel={() => (
                  <div className="px-4">
                    <EditorTaskPanel
                      taskId={DS_SAMPLE_EDITOR_ID}
                      title={t('designSystem.blocks.editorSamplePanel')}
                      hint={t('designSystem.blocks.editorSampleHint')}
                      backLabel={t('designSystem.blocks.editorSampleBack')}
                      doneLabel={t('botEditor.done')}
                      previewLabel={t('designSystem.blocks.editorSampleSheet')}
                      onClose={() => showInfo(t('designSystem.molecules.detailHeaderToast'))}
                      onPreview={() => setEditorPreviewOpen(true)}
                    >
                      <p className="text-sm text-[var(--color-text-muted)]">{t('designSystem.blocks.editorSampleCanvas')}</p>
                    </EditorTaskPanel>
                  </div>
                )}
                canvas={() => <div className="h-full rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)]" />}
                canvasLabel={t('designSystem.blocks.editorSampleCanvas')}
                canvasHint={t('designSystem.blocks.editorSampleHint')}
                isPreviewOpen={editorPreviewOpen}
                onPreviewClose={() => setEditorPreviewOpen(false)}
                previewSheetTitle={t('designSystem.blocks.editorSampleSheet')}
              />
            </EditorShell>
          </div>
        </DsSample>
        <DsSample title={t('designSystem.blocks.editorSampleVersions')}>
          <Button variant="outline" size="sm" onClick={() => setVersionsOpen(true)}>
            <Icon name="History" size={16} /> <span>{t('designSystem.blocks.editorSampleVersions')}</span>
          </Button>
          <DraftVersionsSheet
            isOpen={versionsOpen}
            onClose={() => setVersionsOpen(false)}
            labels={{
              title: t('botEditor.versions.title'),
              description: t('botEditor.versions.description'),
              offline: t('botEditor.versions.offline'),
              loading: t('botEditor.versions.loading'),
              errorTitle: t('botEditor.versions.errorTitle'),
              errorMessage: t('botEditor.versions.errorMessage'),
              emptyTitle: t('botEditor.versions.emptyTitle'),
              emptyMessage: t('botEditor.versions.emptyMessage'),
              current: t('botEditor.versions.current'),
              publishedBy: (name) => t('botEditor.versions.publishedBy', { name }),
              restoreFrom: (date) => t('botEditor.versions.restoreFrom', { date }),
              confirmTitle: t('botEditor.versions.confirmTitle'),
              confirmMessage: (date) => t('botEditor.versions.confirmMessage', { date }),
              confirmAction: t('botEditor.versions.confirmAction'),
              cancel: t('botEditor.versions.cancel'),
              restoreError: t('botEditor.versions.restoreError'),
              restoreConflictMessage: t('botEditor.versions.restoreConflictMessage'),
              restoreNotFoundMessage: t('botEditor.versions.restoreNotFoundMessage'),
              restoreErrorMessage: t('botEditor.versions.restoreErrorMessage'),
            }}
            versions={{
              data: [{ id: DS_SAMPLE_EDITOR_ID, publishedAt: new Date().toISOString(), publishedByName: t('designSystem.blocks.editorSampleVersionPerson'), isCurrent: true }],
              isLoading: false,
              error: null,
              refetch: () => undefined,
            }}
            restore={{ mutateAsync: () => Promise.resolve(), error: null, isPending: false, reset: () => undefined }}
            onRestored={() => undefined}
          />
        </DsSample>
        <DsSample title={t('designSystem.blocks.editorSampleTour')}>
          <Button variant="outline" size="sm" onClick={() => setTourOpen(true)}>
            <Icon name="CircleQuestionMark" size={16} /> <span>{t('designSystem.blocks.editorSampleTour')}</span>
          </Button>
          {tourOpen && (
            <EditorTour
              steps={[{ id: DS_SAMPLE_EDITOR_ID, target: DS_SAMPLE_EDITOR_ID, title: t('designSystem.blocks.editorSampleTourStep'), body: t('designSystem.blocks.editorSampleTourBody') }]}
              labels={{
                progress: (current, total) => t('botEditor.tour.progress', { current, total }),
                skip: t('botEditor.tour.skip'),
                previous: t('botEditor.tour.previous'),
                next: t('botEditor.tour.next'),
                finish: t('botEditor.tour.finish'),
              }}
              onFinish={() => setTourOpen(false)}
              onSkip={() => setTourOpen(false)}
            />
          )}
        </DsSample>
        <DsSample title={t('common.loading')}>
          <div className="h-56 overflow-hidden rounded-xl border border-[var(--color-border)]">
            <EditorSkeleton />
          </div>
        </DsSample>
        <DsSample title={t('designSystem.blocks.editorSampleLoadTitle')}>
          <EditorLoadError
            title={t('designSystem.blocks.editorSampleLoadTitle')}
            message={t('designSystem.blocks.editorSampleLoadMessage')}
            error={null}
            onRetry={() => showInfo(t('designSystem.molecules.detailHeaderToast'))}
          />
        </DsSample>
      </DsBlock>

      <DsBlock title={t('designSystem.blocks.listing')} description={t('designSystem.blocks.listingDescription')} layers={[DS_LAYERS.molecule]}>
        <DsSample title={t('designSystem.molecules.listToolbar')} description={t('designSystem.molecules.listToolbarDescription')}>
          <ListToolbar summary={t('designSystem.molecules.listToolbarSummary')}>
            <ViewModeToggle mode={listMode} onModeChange={setListMode} tableAvailable density={density} />
          </ListToolbar>
        </DsSample>
        <DsSample title={t('designSystem.molecules.filterSheet')} description={t('designSystem.molecules.filterSheetDescription')}>
          <FilterSheet
            title={t('designSystem.molecules.filterSheetTitle')}
            search={<Input type="search" aria-label={t('designSystem.molecules.filterSheetSearch')} placeholder={t('designSystem.molecules.filterSheetSearch')} />}
            chips={sampleFilterOn ? [{ key: DS_SAMPLE_FILTER_VALUES.on, label: t('designSystem.molecules.filterSheetSelect'), onRemove: () => setSampleFilterOn(false) }] : []}
            onClear={() => setSampleFilterOn(false)}
          >
            <Select
              aria-label={t('designSystem.molecules.filterSheetSelect')}
              value={sampleFilterOn ? DS_SAMPLE_FILTER_VALUES.on : DS_SAMPLE_FILTER_VALUES.all}
              onChange={(event) => setSampleFilterOn(event.target.value === DS_SAMPLE_FILTER_VALUES.on)}
              options={[
                { label: t('designSystem.molecules.filterSheetOption'), value: DS_SAMPLE_FILTER_VALUES.all },
                { label: t('designSystem.molecules.filterSheetSelect'), value: DS_SAMPLE_FILTER_VALUES.on },
              ]}
            />
          </FilterSheet>
        </DsSample>
        <DsSample title={t('designSystem.molecules.pagination')}>
          <Pagination currentPage={currentPage} totalPages={5} onPageChange={setCurrentPage} />
        </DsSample>
      </DsBlock>

      <DsBlock title={t('designSystem.organismSamples.accordionTitle')} description={t('designSystem.organismSamples.accordionDescription')} layers={[DS_LAYERS.organism]}>
        <Accordion
          defaultOpenId={DS_SAMPLE_ACCORDION_IDS.first}
          items={[
            { id: DS_SAMPLE_ACCORDION_IDS.first, title: t('designSystem.organismSamples.accordionOne'), content: <p>{t('designSystem.organismSamples.accordionOneBody')}</p> },
            { id: DS_SAMPLE_ACCORDION_IDS.second, title: t('designSystem.organismSamples.accordionTwo'), content: <p>{t('designSystem.organismSamples.accordionTwoBody')}</p> },
          ]}
        />
      </DsBlock>

      <DsBlock title={t('designSystem.organismSamples.tabsTitle')} description={t('designSystem.organismSamples.tabsDescription')} layers={[DS_LAYERS.organism]}>
        <Tabs
          items={[
            { id: DS_SAMPLE_TAB_IDS.first, label: t('designSystem.organismSamples.tabOne'), content: <p className="text-sm text-[var(--color-text-muted)]">{t('designSystem.organismSamples.tabOneBody')}</p> },
            { id: DS_SAMPLE_TAB_IDS.second, label: t('designSystem.organismSamples.tabTwo'), content: <p className="text-sm text-[var(--color-text-muted)]">{t('designSystem.organismSamples.tabTwoBody')}</p> },
          ]}
          defaultTabId={DS_SAMPLE_TAB_IDS.first}
        />
      </DsBlock>
    </div>
  );
};
