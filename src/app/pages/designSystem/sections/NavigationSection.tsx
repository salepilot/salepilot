import React, { useState } from 'react';
import {
  BackButton,
  Badge,
  Button,
  DetailHeader,
  Icon,
  ListToolbar,
  PageHeader,
  Pagination,
  SectionHeader,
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
import { DS_SAMPLE_TAB_IDS } from '../organismSamples.constants';
import { DsBlock, DsSample } from '../DsBlock';

/** Ids de las dos filas de muestra del acordeón (no son texto de la interfaz). */
const DS_SAMPLE_ACCORDION_IDS = { first: 'first', second: 'second' } as const;

/** Dónde estoy y cómo me muevo: encabezados, barra de listado, paginación y pestañas. */

export const NavigationSection: React.FC = () => {
  const { t } = useTranslation();
  const { showInfo } = useToast();
  const [currentPage, setCurrentPage] = useState(1);
  const [listMode, setListMode] = useState<ListViewMode>('cards');
  const density = useGridDensity('showcase');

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

      <DsBlock title={t('designSystem.blocks.listing')} description={t('designSystem.blocks.listingDescription')} layers={[DS_LAYERS.molecule]}>
        <DsSample title={t('designSystem.molecules.listToolbar')} description={t('designSystem.molecules.listToolbarDescription')}>
          <ListToolbar summary={t('designSystem.molecules.listToolbarSummary')}>
            <ViewModeToggle mode={listMode} onModeChange={setListMode} tableAvailable density={density} />
          </ListToolbar>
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
