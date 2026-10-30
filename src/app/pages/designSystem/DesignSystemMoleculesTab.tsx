import React, { useState } from 'react';
import { Button, Icon, Card, CardHeader, CardTitle, CardDescription, CardContent, Tooltip, EmptyState, ErrorState, Pagination, StatCard, UsageMeter, useToast } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { DS_SAMPLE } from '../designSystemShowcase.constants';

export const DesignSystemMoleculesTab: React.FC = () => {
  const { t } = useTranslation();
  const { showWarning, showInfo } = useToast();
  const [currentPage, setCurrentPage] = useState(1);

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
            </CardContent>
          </Card>
        </div>
  );
};
