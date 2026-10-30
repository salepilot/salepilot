import { Icon } from '@/shared/ui';
/* eslint-disable i18next/no-literal-string */
import { useRef } from 'react';
import { useTranslation } from '@/shared/i18n';
import { panelOrigin } from '@/shared/navigation';
import { PlatformPreview } from './PlatformPreview';

export const HeroSection = () => {
  const { t } = useTranslation();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const appUrl = panelOrigin();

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

          {/* CTAs */}
          <div className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <a
              href={`${appUrl}/signup`}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-6 py-3.5 text-sm font-bold text-[var(--color-primary-contrast)] transition-all hover:bg-[var(--color-primary-hover)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] focus:ring-offset-2 shadow-sm"
            >
              {t('marketing.heroPrimaryCta')}
              <Icon size={16} name="ArrowRight" className="h-4 w-4" />
            </a>
            <a
              href={`${appUrl}/login`}
              className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-3.5 text-sm font-bold text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-subtle)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] focus:ring-offset-2"
            >
              {t('marketing.heroSecondaryCta')}
            </a>
          </div>

          {/* Proof Trust Bullet Row */}
          <div className="mt-8 flex flex-wrap items-center gap-4 text-xs font-semibold text-[var(--color-text-muted)] border-t border-[var(--color-border)]/60 pt-5">
            <span className="flex items-center gap-1.5">
              <Icon size={16} name="CircleCheck" className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              Sincronización Multicanal
            </span>
            <span className="flex items-center gap-1.5">
              <Icon size={16} name="CircleCheck" className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              Sin tarjeta de crédito
            </span>
            <span className="flex items-center gap-1.5">
              <Icon size={16} name="CircleCheck" className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              Configuración en 5 minutos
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
