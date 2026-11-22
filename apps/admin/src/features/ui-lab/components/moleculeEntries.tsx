import { useState } from 'react';
import {
  Button,
  DetailHeader,
  Dialog,
  EmptyState,
  ErrorState,
  FormField,
  Icon,
  IconButton,
  Input,
  ListToolbar,
  LoadingRegion,
  PageHeader,
  Pagination,
  SegmentedControl,
  Skeleton,
  StatCard,
  Tooltip,
  Badge,
} from '@salepilot/ui';
import { t } from '@/shared/i18n';
import type { CatalogEntry } from '../lib/catalog.types';
import { PROP_LABELS } from '../lib/uiLab.constants';
import { Sample, sampleOption, VariantGroup } from './CatalogParts';

const SEGMENT_OPTIONS = [1, 2, 3].map((n) => ({ value: String(n), label: sampleOption(n) }));
const NOOP = (): void => undefined;

const SegmentedDemo = ({ disabled }: { disabled: boolean }) => {
  const [value, setValue] = useState('1');
  return (
    <fieldset disabled={disabled} className="flex min-w-0 flex-col gap-3">
      <Sample name={PROP_LABELS.radio}>
        <SegmentedControl label={t('uiLab.sample.label')} options={SEGMENT_OPTIONS} value={value} onChange={setValue} />
      </Sample>
      <Sample name={PROP_LABELS.pressed}>
        <SegmentedControl label={t('uiLab.sample.label')} options={SEGMENT_OPTIONS} value={value} onChange={setValue} semantics="pressed" fill />
      </Sample>
    </fieldset>
  );
};

const DialogDemo = ({ disabled }: { disabled: boolean }) => {
  const [open, setOpen] = useState<'dismissible' | 'blocking' | null>(null);
  const close = (): void => setOpen(null);
  return (
    <div className="flex flex-wrap gap-3">
      <Sample name={PROP_LABELS.dismissible}>
        <Button variant="outline" disabled={disabled} onClick={() => setOpen('dismissible')}>
          <Icon name="ExternalLink" size="sm" />
          {t('uiLab.sample.open')}
        </Button>
      </Sample>
      <Sample name={PROP_LABELS.blocking}>
        <Button variant="outline" disabled={disabled} onClick={() => setOpen('blocking')}>
          <Icon name="Lock" size="sm" />
          {t('uiLab.sample.open')}
        </Button>
      </Sample>
      <Dialog isOpen={open !== null} onClose={close} dismissible={open === 'dismissible'} title={t('uiLab.sample.title')} description={t('uiLab.sample.description')} showCloseButton={false}>
        <div className="flex justify-end">
          <Button variant="primary" onClick={close}>
            <Icon name="X" size="sm" />
            {t('uiLab.sample.close')}
          </Button>
        </div>
      </Dialog>
    </div>
  );
};

export const MOLECULE_ENTRIES: readonly CatalogEntry[] = [
  {
    id: 'formField',
    name: 'FormField',
    layer: 'molecule',
    description: t('uiLab.components.formField.description'),
    render: ({ disabled }) => (
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <Sample name="hint">
          <FormField label={t('uiLab.sample.label')} hint={t('uiLab.sample.hint')}>
            <Input disabled={disabled} />
          </FormField>
        </Sample>
        <Sample name="error">
          <FormField label={t('uiLab.sample.label')} error={t('uiLab.sample.error')}>
            <Input disabled={disabled} />
          </FormField>
        </Sample>
        <Sample name="required">
          <FormField label={t('uiLab.sample.label')} required>
            <Input disabled={disabled} />
          </FormField>
        </Sample>
      </div>
    ),
  },
  {
    id: 'emptyState',
    name: 'EmptyState',
    layer: 'molecule',
    description: t('uiLab.components.emptyState.description'),
    render: () => (
      <EmptyState
        title={t('uiLab.sample.title')}
        description={t('uiLab.sample.description')}
        icon={<Icon name="Inbox" size="lg" />}
        actionLabel={t('uiLab.sample.action')}
        actionIcon={<Icon name="Plus" size="sm" />}
        onAction={NOOP}
        headingLevel="h3"
      />
    ),
  },
  {
    id: 'errorState',
    name: 'ErrorState',
    layer: 'molecule',
    description: t('uiLab.components.errorState.description'),
    render: () => (
      <ErrorState
        title={t('uiLab.sample.title')}
        message={t('uiLab.sample.description')}
        requestId="req_01HXYZ"
        requestIdLabel={t('uiLab.sample.requestId')}
        onRetry={NOOP}
        retryLabel={t('uiLab.sample.retry')}
        headingLevel="h3"
      />
    ),
  },
  {
    id: 'loadingRegion',
    name: 'LoadingRegion',
    layer: 'molecule',
    description: t('uiLab.components.loadingRegion.description'),
    render: () => (
      <LoadingRegion label={t('uiLab.sample.loading')}>
        <div className="flex flex-col gap-2">
          <Skeleton variant="text" />
          <Skeleton variant="rectangular" className="h-16 w-full" />
        </div>
      </LoadingRegion>
    ),
  },
  {
    id: 'pageHeader',
    name: 'PageHeader',
    layer: 'molecule',
    description: t('uiLab.components.pageHeader.description'),
    render: () => (
      <PageHeader
        title={t('uiLab.sample.title')}
        description={t('uiLab.sample.description')}
        headingLevel="h3"
        badges={<Badge variant="primary">{t('uiLab.sample.label')}</Badge>}
        actions={
          <Button variant="primary">
            <Icon name="Plus" size="sm" />
            {t('uiLab.sample.action')}
          </Button>
        }
      />
    ),
  },
  {
    id: 'detailHeader',
    name: 'DetailHeader',
    layer: 'molecule',
    description: t('uiLab.components.detailHeader.description'),
    render: () => (
      <div className="flex flex-col gap-4">
        <Sample name="default">
          <DetailHeader title={t('uiLab.sample.title')} subtitle={t('uiLab.sample.description')} onBack={NOOP} backLabel={t('uiLab.sample.back')} headingLevel="h3" />
        </Sample>
        <Sample name="isLoading">
          <DetailHeader title={t('uiLab.sample.title')} onBack={NOOP} backLabel={t('uiLab.sample.back')} headingLevel="h3" isLoading />
        </Sample>
      </div>
    ),
  },
  {
    id: 'listToolbar',
    name: 'ListToolbar',
    layer: 'molecule',
    description: t('uiLab.components.listToolbar.description'),
    render: ({ disabled }) => (
      <div className="flex flex-col gap-3">
        <Sample name="default">
          <ListToolbar summary={t('uiLab.sample.summary')} loadingLabel={t('uiLab.sample.loading')}>
            <IconButton aria-label={t('uiLab.sample.iconAction')} variant="outline" disabled={disabled} icon={<Icon name="Funnel" size="sm" />} />
          </ListToolbar>
        </Sample>
        <Sample name="isLoading">
          <ListToolbar summary={t('uiLab.sample.summary')} loadingLabel={t('uiLab.sample.loading')} isLoading />
        </Sample>
      </div>
    ),
  },
  {
    id: 'pagination',
    name: 'Pagination',
    layer: 'molecule',
    description: t('uiLab.components.pagination.description'),
    render: ({ disabled }) => (
      <div className="flex flex-col gap-3">
        <Sample name='mode="pagination"'>
          <Pagination
            currentPage={2}
            totalPages={5}
            onPageChange={NOOP}
            isLoading={disabled}
            labels={{ navigation: t('uiLab.sample.navigation'), pageOf: t('uiLab.sample.page', { page: 2, total: 5 }), previous: t('uiLab.sample.previous'), next: t('uiLab.sample.next') }}
          />
        </Sample>
        <Sample name='mode="load-more"'>
          <Pagination
            mode="load-more"
            hasMore
            isLoading={disabled}
            currentPage={1}
            totalPages={1}
            onPageChange={NOOP}
            onLoadMore={NOOP}
            labels={{ navigation: t('uiLab.sample.navigation'), pageOf: '', previous: t('uiLab.sample.previous'), next: t('uiLab.sample.next'), loadMore: t('uiLab.sample.action') }}
          />
        </Sample>
      </div>
    ),
  },
  {
    id: 'segmentedControl',
    name: 'SegmentedControl',
    layer: 'molecule',
    description: t('uiLab.components.segmentedControl.description'),
    render: ({ disabled }) => <SegmentedDemo disabled={disabled} />,
  },
  {
    id: 'statCard',
    name: 'StatCard',
    layer: 'molecule',
    description: t('uiLab.components.statCard.description'),
    render: () => (
      <div className="flex flex-col gap-3">
        <VariantGroup title="layout">
          {(['showcase', 'inline', 'centered'] as const).map((layout) => (
            <Sample key={layout} name={layout} className="min-w-[12rem] flex-1">
              <StatCard
                label={t('uiLab.sample.label')}
                value={t('uiLab.sample.value')}
                layout={layout}
                icon={<Icon name="Users" size="md" />}
                trend={{ value: t('uiLab.sample.trend'), direction: 'up', sentiment: 'good' }}
              />
            </Sample>
          ))}
        </VariantGroup>
        <Sample name="isLoading">
          <StatCard label={t('uiLab.sample.label')} isLoading loadingLabel={t('uiLab.sample.loading')} />
        </Sample>
      </div>
    ),
  },
  {
    id: 'tooltip',
    name: 'Tooltip',
    layer: 'molecule',
    description: t('uiLab.components.tooltip.description'),
    render: ({ disabled }) => (
      <Tooltip content={t('uiLab.sample.tooltip')}>
        <Button variant="outline" disabled={disabled}>
          <Icon name="Info" size="sm" />
          {t('uiLab.sample.label')}
        </Button>
      </Tooltip>
    ),
  },
  {
    id: 'dialog',
    name: 'Dialog',
    layer: 'organism',
    description: t('uiLab.components.dialog.description'),
    render: ({ disabled }) => <DialogDemo disabled={disabled} />,
  },
];
