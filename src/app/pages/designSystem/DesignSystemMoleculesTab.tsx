import React, { useState } from 'react';
import { AlertBanner, Badge, Button, Chip, FormField, IconButton, Input, DetailHeader, Icon, ListRowButton, ListToolbar, PageHeader, SectionHeader, SegmentedControl, ViewModeToggle, Card, CardHeader, CardTitle, CardDescription, CardContent, Tooltip, EmptyState, ErrorState, Pagination, StatCard, UsageMeter, useToast } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { useGridDensity } from '@/shared/hooks';
import type { ListViewMode } from '@/shared/ui';
import { panelPath } from '@/shared/navigation';
import { DS_SAMPLE, DS_SEGMENT } from '../designSystemShowcase.constants';
import { DesignSystemMoleculeSamples } from './DesignSystemMoleculeSamples';

export const DesignSystemMoleculesTab: React.FC = () => {
  const { t } = useTranslation();
  const { showWarning, showInfo } = useToast();
  const [currentPage, setCurrentPage] = useState(1);
  const [listMode, setListMode] = useState<ListViewMode>('cards');
  const density = useGridDensity('showcase');
  const [chipPressed, setChipPressed] = useState(false);
  const [segment, setSegment] = useState<string>(DS_SEGMENT.month);
  const [rowActive, setRowActive] = useState(false);

  return (
        <div className="space-y-8 pt-2">
          <Card>
            <CardHeader>
              <CardTitle>{t('designSystem.molecules.title')}</CardTitle>
              <CardDescription>{t('designSystem.molecules.description')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-8">
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.molecules.tooltip')}</h4>
                <div className="flex items-center gap-4">
                  <Tooltip content={t('designSystem.molecules.tooltipContent')}>
                    <Button variant="outline" size="sm">{t('designSystem.molecules.tooltipButton')}</Button>
                  </Tooltip>
                </div>
              </div>
  
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.molecules.empty')}</h4>
                <EmptyState
                  title={t('designSystem.molecules.emptyTitle')}
                  description={t('designSystem.molecules.emptyDescription')}
                  actionLabel={t('designSystem.molecules.emptyAction')}
                  onAction={() => showInfo(t('designSystem.molecules.emptyToast'))}
                />
              </div>
  
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.molecules.error')}</h4>
                <ErrorState
                  title={t('designSystem.molecules.errorTitle')}
                  message={t('designSystem.molecules.errorMessage')}
                  requestId={DS_SAMPLE.requestId}
                  onRetry={() => showWarning(t('designSystem.molecules.errorRetryToast'))}
                />
              </div>
  
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.molecules.pagination')}</h4>
                <Pagination currentPage={currentPage} totalPages={5} onPageChange={setCurrentPage} />
              </div>
  
              <div className="space-y-3">
                <div>
                  <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.molecules.statCard')}</h4>
                  <p className="mt-1 text-xs text-[var(--color-text-muted)]">{t('designSystem.molecules.statCardDescription')}</p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  <StatCard
                    layout="showcase"
                    tone="success"
                    icon={<Icon name="TrendingUp" size={20} />}
                    value={t('designSystem.molecules.statCardValue')}
                    label={t('designSystem.molecules.statCardLabel')}
                    description={t('designSystem.molecules.statCardDescription')}
                  />
                  <StatCard
                    layout="inline"
                    tone="primary"
                    icon={<Icon name="Clock" size={20} />}
                    value={t('designSystem.molecules.statCardInlineValue')}
                    label={t('dashboard.metrics.avgResponseTime')}
                    trend={{ value: t('designSystem.molecules.statCardTrendValue'), direction: 'down', sentiment: 'good', caption: t('dashboard.variation.vsPrevious') }}
                  />
                  <StatCard
                    layout="centered"
                    tone="warning"
                    icon={<Icon name="Calculator" size={20} />}
                    value={t('designSystem.molecules.statCardCenteredValue')}
                    label={t('marketing.calcExtraOrdersLabel')}
                  />
                </div>
              </div>
  
              <div className="space-y-3">
                <div>
                  <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.molecules.usageMeter')}</h4>
                  <p className="mt-1 text-xs text-[var(--color-text-muted)]">{t('designSystem.molecules.usageMeterDescription')}</p>
                </div>
                <div className="max-w-xs">
                  <UsageMeter
                    label={t('designSystem.molecules.usageMeterLabel')}
                    used={125}
                    limit={500}
                    unit={t('designSystem.molecules.usageMeterUnit')}
                    percentage={25}
                    remaining={375}
                    tone="ok"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.molecules.detailHeader')}</h4>
                  <p className="mt-1 text-xs text-[var(--color-text-muted)]">{t('designSystem.molecules.detailHeaderDescription')}</p>
                </div>
                <DetailHeader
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
              </div>

              <div className="space-y-3">
                <div>
                  <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.molecules.pageHeader')}</h4>
                  <p className="mt-1 text-xs text-[var(--color-text-muted)]">{t('designSystem.molecules.pageHeaderDescription')}</p>
                </div>
                <PageHeader
                  title={t('designSystem.molecules.pageHeaderTitle')}
                  description={t('designSystem.molecules.pageHeaderSubtitle')}
                  actions={
                    <Button variant="primary" size="md" onClick={() => showInfo(t('designSystem.molecules.detailHeaderToast'))}>
                      <Icon name="Plus" size={16} /> <span>{t('designSystem.molecules.pageHeaderAction')}</span>
                    </Button>
                  }
                />
              </div>

              <div className="space-y-3">
                <div>
                  <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.molecules.listToolbar')}</h4>
                  <p className="mt-1 text-xs text-[var(--color-text-muted)]">{t('designSystem.molecules.listToolbarDescription')}</p>
                </div>
                <ListToolbar summary={t('designSystem.molecules.listToolbarSummary')}>
                  <ViewModeToggle mode={listMode} onModeChange={setListMode} tableAvailable density={density} />
                </ListToolbar>
              </div>
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.molecules.sectionHeader')}</h4>
                <SectionHeader
                  title={t('designSystem.molecules.sectionTitle')}
                  description={t('designSystem.molecules.sectionDescription')}
                  actions={<Badge variant="info" size="sm">{t('designSystem.molecules.sectionBadge')}</Badge>}
                />
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.molecules.segmented')}</h4>
                <SegmentedControl
                  label={t('designSystem.molecules.segmentedLabel')}
                  value={segment}
                  onChange={setSegment}
                  options={[
                    { value: DS_SEGMENT.month, label: t('designSystem.molecules.segmentMonth') },
                    { value: DS_SEGMENT.year, label: t('designSystem.molecules.segmentYear') },
                  ]}
                />
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.molecules.viewToggle')}</h4>
                <ViewModeToggle mode={listMode} onModeChange={setListMode} tableAvailable density={density} />
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.molecules.row')}</h4>
                <div className="overflow-hidden rounded-xl border border-[var(--color-border)]">
                  <ListRowButton active={rowActive} onClick={() => setRowActive((value) => !value)} className="p-3 text-sm">
                    {t('designSystem.molecules.rowLabel')}
                  </ListRowButton>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.molecules.chip')}</h4>
                <div className="flex flex-wrap items-center gap-2">
                  <Chip icon="Moon" pressed={chipPressed} onClick={() => setChipPressed((value) => !value)}>
                    {t('designSystem.molecules.chipToggle')}
                  </Chip>
                  <Chip shape="pill">{t('designSystem.molecules.chipPill')}</Chip>
                </div>
              </div>
              <div className="space-y-3">
                <div>
                  <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.molecules.formField')}</h4>
                  <p className="mt-1 text-xs text-[var(--color-text-muted)]">{t('designSystem.molecules.formFieldDescription')}</p>
                </div>
                <div className="max-w-sm">
                  <FormField label={t('designSystem.molecules.formFieldLabel')} hint={t('designSystem.molecules.formFieldHint')}>
                    <Input placeholder={t('designSystem.molecules.formFieldPlaceholder')} />
                  </FormField>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.molecules.iconButton')}</h4>
                  <p className="mt-1 text-xs text-[var(--color-text-muted)]">{t('designSystem.molecules.iconButtonDescription')}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <IconButton aria-label={t('designSystem.molecules.iconButtonEdit')} title={t('designSystem.molecules.iconButtonEdit')} variant="ghost">
                    <Icon name="Pencil" size={16} />
                  </IconButton>
                  <IconButton aria-label={t('designSystem.molecules.iconButtonCopy')} title={t('designSystem.molecules.iconButtonCopy')} variant="outline">
                    <Icon name="Copy" size={16} />
                  </IconButton>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.molecules.alertBanner')}</h4>
                  <p className="mt-1 text-xs text-[var(--color-text-muted)]">{t('designSystem.molecules.alertBannerDescription')}</p>
                </div>
                <AlertBanner
                  variant="info"
                  title={t('designSystem.molecules.alertBannerTitle')}
                  description={t('designSystem.molecules.alertBannerText')}
                />
              </div>

            </CardContent>
          </Card>

          <DesignSystemMoleculeSamples />
        </div>
  );
};
