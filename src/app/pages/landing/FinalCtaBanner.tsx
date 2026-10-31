import { useTranslation } from '@/shared/i18n';
import { Icon, LinkButton } from '@/shared/ui';
import { panelOrigin } from '@/shared/navigation';

export const FinalCtaBanner = () => {
  const { t } = useTranslation();
  const appUrl = panelOrigin();

  return (
    <section aria-labelledby="final-cta-title" className="px-4 py-16 sm:px-6 sm:py-24 lg:px-8 bg-[var(--color-surface)]">
      <div className="mx-auto flex max-w-7xl flex-col items-start gap-8 rounded-3xl bg-[var(--color-primary)] p-8 text-[var(--color-primary-contrast)] sm:p-12 md:flex-row md:items-center md:justify-between lg:p-16 shadow-2xl">
        <div className="max-w-2xl space-y-3">
          <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-[0.15em] opacity-90">
            <Icon size={16} name="Sparkles" className="h-4 w-4" />
            {t('marketing.finalEyebrow')}
          </p>
          <h2 id="final-cta-title" className="text-3xl font-black tracking-tight sm:text-4xl lg:text-5xl">
            {t('marketing.finalTitle')}
          </h2>
          <p className="text-base leading-relaxed opacity-90 sm:text-lg">
            {t('marketing.finalDescription')}
          </p>
        </div>

        <div className="w-full shrink-0 md:w-auto">
          <LinkButton to={`${appUrl}/signup`} variant="secondary" size="lg" fullWidth className="md:w-auto">
            {t('marketing.finalCta')}
            <Icon size={16} name="ArrowRight" className="h-4 w-4" />
          </LinkButton>
        </div>
      </div>
    </section>
  );
};
