import { Icon } from '@/shared/ui';
import { LANDING_ICONS } from './landingIcons.constants';
/* eslint-disable i18next/no-literal-string */
import { useTranslation } from '@/shared/i18n';

export const MetricsGrid = () => {
  const { t } = useTranslation();

  const metrics = [
    {
      icon: LANDING_ICONS.trendingUp,
      value: t('marketing.metric1Value') || '+140%',
      label: t('marketing.metric1Label') || 'Conversión en chats',
      desc: t('marketing.metric1Desc') || 'Mayor tasa de cierre gracias a respuestas instantáneas y catálogo integrado.',
      accent: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      icon: LANDING_ICONS.zap,
      value: t('marketing.metric2Value') || '< 5s',
      label: t('marketing.metric2Label') || 'Respuesta de IA',
      desc: t('marketing.metric2Desc') || 'Atención inmediata 24/7 sin dejar prospectos esperando en horas pico.',
      accent: 'text-indigo-600 dark:text-indigo-400',
    },
    {
      icon: LANDING_ICONS.clock,
      value: t('marketing.metric3Value') || '3x',
      label: t('marketing.metric3Label') || 'Rapidez de despacho',
      desc: t('marketing.metric3Desc') || 'Flujo directo de chat a orden con guía de envío autogenerada.',
      accent: 'text-amber-600 dark:text-amber-400',
    },
    {
      icon: LANDING_ICONS.verified,
      value: t('marketing.metric4Value') || '100%',
      label: t('marketing.metric4Label') || 'Stock sincronizado',
      desc: t('marketing.metric4Desc') || 'Cero ventas perdidas por productos agotados o precios desactualizados.',
      accent: 'text-sky-600 dark:text-sky-400',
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
          {metrics.map((m) => {
            return (
              <div
                key={m.label}
                className="group relative flex flex-col justify-between rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-xs transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-primary-light)] text-[var(--color-primary)]">
                      <Icon name={m.icon} size={20} />
                    </span>
                    <span className={`text-2xl sm:text-3xl font-black font-mono tabular-nums ${m.accent}`}>
                      {m.value}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-[var(--color-text)] flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-primary)] shrink-0" aria-hidden="true" />
                    <span>{m.label}</span>
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[var(--color-text-muted)]">
                    {m.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Source citation footnote */}
        <p className="mt-8 text-center text-[11px] leading-relaxed text-[var(--color-text-muted)] flex items-center justify-center gap-1.5 font-medium px-4">
          <Icon size={14} name="Info" className="h-3.5 w-3.5 shrink-0 text-[var(--color-primary)]" />
          <span>{t('marketing.metricsSource')}</span>
        </p>
      </div>
    </section>
  );
};
