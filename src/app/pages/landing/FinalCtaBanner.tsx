import { useTranslation } from '@/shared/i18n';
import { Icon } from '@/shared/ui';
import { panelOrigin } from '@/shared/navigation';

export const FinalCtaBanner = () => {
  const { t } = useTranslation();
  const appUrl = panelOrigin();

  return (
    <section className="px-4 py-16 sm:px-6 sm:py-24 lg:px-8 bg-[var(--color-surface)]">
      <div className="mx-auto flex max-w-7xl flex-col items-start gap-8 rounded-3xl bg-[var(--color-primary)] p-8 text-[var(--color-primary-contrast)] sm:p-12 md:flex-row md:items-center md:justify-between lg:p-16 shadow-2xl">
        <div className="max-w-2xl space-y-3">
          <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-[0.15em] opacity-90">
            <Icon size={16} name="Sparkles" className="h-4 w-4" />
            {t('marketing.finalEyebrow')}
          </p>
          <h2 className="text-3xl font-black tracking-tight sm:text-4xl lg:text-5xl">
            {t('marketing.finalTitle')}
          </h2>
          <p className="text-base leading-relaxed opacity-90 sm:text-lg">
            {t('marketing.finalDescription')}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto shrink-0">
          <a
            href={`${appUrl}/signup`}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[var(--color-surface)] px-6 py-3.5 text-sm font-bold text-[var(--color-text)] transition-transform hover:scale-105 hover:bg-[var(--color-surface-subtle)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary-contrast)] focus:ring-offset-2 focus:ring-offset-[var(--color-primary)] shadow-md"
          >
            {t('marketing.finalCta')}
            <Icon size={16} name="ArrowRight" className="h-4 w-4" />
          </a>
        </div>
      </div>
    </section>
  );
};
