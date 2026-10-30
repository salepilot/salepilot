import { Icon, StatCard, type IconName, type StatCardTone } from '@/shared/ui';
import { LANDING_ICONS } from './landingIcons.constants';
/* eslint-disable i18next/no-literal-string */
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
      icon: LANDING_ICONS.trendingUp,
      value: t('marketing.metric1Value') || '+140%',
      label: t('marketing.metric1Label') || 'Conversión en chats',
      desc: t('marketing.metric1Desc') || 'Mayor tasa de cierre gracias a respuestas instantáneas y catálogo integrado.',
      tone: 'success',
    },
    {
      icon: LANDING_ICONS.zap,
      value: t('marketing.metric2Value') || '< 5s',
      label: t('marketing.metric2Label') || 'Respuesta de IA',
      desc: t('marketing.metric2Desc') || 'Atención inmediata 24/7 sin dejar prospectos esperando en horas pico.',
      tone: 'primary',
    },
    {
      icon: LANDING_ICONS.clock,
      value: t('marketing.metric3Value') || '3x',
      label: t('marketing.metric3Label') || 'Rapidez de despacho',
      desc: t('marketing.metric3Desc') || 'Flujo directo de chat a orden con guía de envío autogenerada.',
      tone: 'warning',
    },
    {
      icon: LANDING_ICONS.verified,
      value: t('marketing.metric4Value') || '100%',
      label: t('marketing.metric4Label') || 'Stock sincronizado',
      desc: t('marketing.metric4Desc') || 'Cero ventas perdidas por productos agotados o precios desactualizados.',
      tone: 'info',
    },
  ];

  return (
    <section id="metrics" className="scroll-mt-12 border-y border-[var(--color-border)] bg-[var(--color-surface-subtle)] py-14 sm:py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto mb-10 max-w-2xl text-center">
          <p className="mb-2.5 text-xs font-bold uppercase tracking-[0.15em] text-[var(--color-primary)]">
            {t('marketing.metricsEyebrow') || 'Resultados comprobados'}
          </p>
          <h2 className="text-2xl font-extrabold tracking-tight text-[var(--color-text)] sm:text-3xl lg:text-4xl">
            {t('marketing.metricsTitle') || 'El impacto real de sincronizar tus ventas por chat'}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[var(--color-text-muted)] sm:text-base">
            {t('marketing.metricsSubtitle') || 'Métricas promedio obtenidas por marcas y negocios retail en los primeros 60 días.'}
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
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
        <p className="mt-8 flex items-center justify-center gap-1.5 px-4 text-center text-[11px] font-medium leading-relaxed text-[var(--color-text-muted)]">
          <Icon size={14} name="Info" className="h-3.5 w-3.5 shrink-0 text-[var(--color-primary)]" />
          <span>{t('marketing.metricsSource')}</span>
        </p>
      </div>
    </section>
  );
};
