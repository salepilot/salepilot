import { Icon, SourcesFooter, type IconName } from '@/shared/ui';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { useTranslation } from '@/shared/i18n';
import { DEMO_BOT_CONFIDENCE, getDemoBotSource } from './demo.constants';
import { LANDING_SECTION_IDS } from './landingSections.constants';
import { LandingSectionIntro } from './LandingSectionIntro';

interface TrustPoint {
  icon: IconName;
  title: string;
  description: string;
}

/** Bloque de confianza: el bot responde con datos reales, cita sus fuentes y no confirma ventas. */
export const AiTrustSection = () => {
  const { t } = useTranslation();

  const points: TrustPoint[] = [
    { icon: 'Package', title: t('marketing.trustPoint1Title'), description: t('marketing.trustPoint1Desc') },
    { icon: 'BadgeCheck', title: t('marketing.trustPoint2Title'), description: t('marketing.trustPoint2Desc') },
    { icon: 'UserRound', title: t('marketing.trustPoint3Title'), description: t('marketing.trustPoint3Desc') },
  ];

  return (
    <section
      id={LANDING_SECTION_IDS.trust}
      aria-labelledby="trust-title"
      className="scroll-mt-12 py-16 sm:py-24 bg-[var(--color-surface)]"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <LandingSectionIntro
          id="trust-title"
          eyebrow={t('marketing.trustEyebrow')}
          title={t('marketing.trustTitle')}
          description={t('marketing.trustDescription')}
        />

        <div className={RESPONSIVE_GRID.plans}>
          {points.map((point) => (
            <article
              key={point.title}
              className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-6 sm:p-8 shadow-xs"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--color-primary-light)] text-[var(--color-primary)]">
                <Icon name={point.icon} size={24} />
              </span>
              <h3 className="mt-4 text-xl font-bold text-[var(--color-text)]">{point.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-[var(--color-text-muted)]">{point.description}</p>
            </article>
          ))}
        </div>

        {/* Ejemplo vivo: la misma cita que se ve en el panel, con los componentes reales. */}
        <div className="mx-auto mt-10 max-w-2xl">
          <p className="text-center text-xs font-bold uppercase tracking-[0.15em] text-[var(--color-text-muted)]">
            {t('marketing.trustExampleTitle')}
          </p>
          <div className="mt-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-5">
            <div className="flex items-start gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-primary-light)] p-1.5">
                <Icon name="Bot" size={16} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-[var(--color-text)]">{t('marketing.previewBotSender')}</p>
                <div className="mt-1 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-sm leading-relaxed text-[var(--color-text)]">
                  <p>{t('marketing.trustExampleAnswer')}</p>
                  <SourcesFooter sources={[getDemoBotSource()]} confidence={DEMO_BOT_CONFIDENCE} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
