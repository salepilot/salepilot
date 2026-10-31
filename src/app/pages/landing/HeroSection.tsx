import { Icon, LinkButton } from '@/shared/ui';
import { useEffect, useRef } from 'react';
import { useTranslation } from '@/shared/i18n';
import { panelOrigin } from '@/shared/navigation';
import { PlatformPreview } from './PlatformPreview';

export const HeroSection = () => {
  const { t } = useTranslation();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const appUrl = panelOrigin();

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <section className="relative isolate overflow-hidden bg-[var(--color-surface)] py-12 sm:py-20 lg:py-24">
      {/* Background Soft Glow Canvas */}
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,var(--color-primary-light),transparent_60%)] opacity-60" />

      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:gap-12 lg:px-8">
        {/* Hero Left Column */}
        <div className="flex flex-col items-start text-left">
          {/* Eyebrow badge */}
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)]/80 px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.12em] text-[var(--color-primary)] shadow-2xs backdrop-blur-xs">
            <Icon size={16} name="Sparkles" className="h-4 w-4" />
            <span>{t('marketing.heroEyebrow')}</span>
          </div>

          {/* Sized Hero Headline with text-wrap: balance */}
          <h1
            ref={headingRef}
            tabIndex={-1}
            className="max-w-2xl text-3xl sm:text-5xl lg:text-6xl font-black leading-[1.08] tracking-tight text-[var(--color-text)] outline-none [text-wrap:balance]"
          >
            {t('marketing.heroTitle')}
          </h1>

          {/* Hero Value Prop Description */}
          <p className="mt-6 max-w-xl text-base leading-relaxed text-[var(--color-text-muted)] sm:text-lg">
            {t('marketing.heroDescription')}
          </p>

          {/* CTAs: la principal lleva al alta y dice lo mismo que el encabezado y el cierre. */}
          <div className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <LinkButton to={`${appUrl}/signup`} size="lg" fullWidth className="sm:w-auto">
              {t('marketing.createAccount')}
              <Icon size={16} name="ArrowRight" />
            </LinkButton>
            <LinkButton to={`${appUrl}/login`} variant="outline" size="lg" fullWidth className="sm:w-auto">
              {t('marketing.logIn')}
            </LinkButton>
          </div>

          {/* Proof Trust Bullet Row */}
          <div className="mt-8 flex flex-wrap items-center gap-4 text-xs font-semibold text-[var(--color-text-muted)] border-t border-[var(--color-border)]/60 pt-5">
            <span className="flex items-center gap-1.5">
              <Icon size={16} name="CircleCheck" className="h-4 w-4 text-[var(--color-success-text)]" />
              {t('marketing.heroTrustMultichannel')}
            </span>
            <span className="flex items-center gap-1.5">
              <Icon size={16} name="CircleCheck" className="h-4 w-4 text-[var(--color-success-text)]" />
              {t('marketing.heroTrustNoCard')}
            </span>
            <span className="flex items-center gap-1.5">
              <Icon size={16} name="CircleCheck" className="h-4 w-4 text-[var(--color-success-text)]" />
              {t('marketing.heroTrustSetup')}
            </span>
          </div>
        </div>

        {/* Hero Right Column: Live Interactive Simulator */}
        <div className="w-full">
          <PlatformPreview />
        </div>
      </div>
    </section>
  );
};
