import { Icon, StatCard, TextLink, type IconName, type StatCardTone } from '@/shared/ui';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { LANDING_ICONS } from './landingIcons.constants';
import { LANDING_SECTION_IDS } from './landingSections.constants';
import { LandingSectionIntro } from './LandingSectionIntro';
import { METRICS_SOURCE_URL } from './metrics.constants';
import { useTranslation } from '@/shared/i18n';

interface LandingMetric {
  icon: IconName;
  value: string;
  label: string;
  desc: string;
  tone: StatCardTone;
}

export const MetricsGrid = () => {
  const { t } = useTranslation();

  const metrics: LandingMetric[] = [
    {
      icon: LANDING_ICONS.sales,
      value: t('marketing.metric1Value'),
      label: t('marketing.metric1Label'),
      desc: t('marketing.metric1Desc'),
      tone: 'success',
    },
    {
      icon: LANDING_ICONS.orders,
      value: t('marketing.metric2Value'),
      label: t('marketing.metric2Label'),
      desc: t('marketing.metric2Desc'),
      tone: 'primary',
    },
    {
      icon: LANDING_ICONS.trendingUp,
      value: t('marketing.metric3Value'),
      label: t('marketing.metric3Label'),
      desc: t('marketing.metric3Desc'),
      tone: 'warning',
    },
    {
      icon: LANDING_ICONS.mobile,
      value: t('marketing.metric4Value'),
      label: t('marketing.metric4Label'),
      desc: t('marketing.metric4Desc'),
      tone: 'info',
    },
  ];

  return (
    <section
      id={LANDING_SECTION_IDS.metrics}
      aria-labelledby="metrics-title"
      className="scroll-mt-12 border-y border-[var(--color-border)] bg-[var(--color-surface-subtle)] py-14 sm:py-16"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <LandingSectionIntro
          id="metrics-title"
          eyebrow={t('marketing.metricsEyebrow')}
          title={t('marketing.metricsTitle')}
          description={t('marketing.metricsSubtitle')}
        />

        <div className={RESPONSIVE_GRID.form}>
          {metrics.map((metric) => (
            <StatCard
              key={metric.label}
              layout="showcase"
              tone={metric.tone}
              icon={<Icon name={metric.icon} size={20} />}
              value={metric.value}
              label={metric.label}
              description={metric.desc}
            />
          ))}
        </div>

        {/* Source citation footnote */}
        <p className="mt-8 flex items-start justify-center gap-1.5 px-4 text-center text-xs font-medium leading-relaxed text-[var(--color-text-muted)]">
          <Icon size={14} name="Info" className="h-3.5 w-3.5 shrink-0 text-[var(--color-primary)]" />
          <span>
            {t('marketing.metricsSourcePrefix')}{' '}
            <TextLink href={METRICS_SOURCE_URL} external underline="always">
              {t('marketing.metricsSourceLinkLabel')}
            </TextLink>
          </span>
        </p>
      </div>
    </section>
  );
};
