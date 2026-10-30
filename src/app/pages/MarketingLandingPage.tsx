import { useEffect } from 'react';
import { useTranslation } from '@/shared/i18n';
import { hideDevPanelTrigger } from '@/shared/config/devPanel';
import { BentoGridFeatures } from './landing/BentoGridFeatures';
import { FaqSection } from './landing/FaqSection';
import { FinalCtaBanner } from './landing/FinalCtaBanner';
import { HeroSection } from './landing/HeroSection';
import { LandingFooter } from './landing/LandingFooter';
import { LandingHeader } from './landing/LandingHeader';
import { MetricsGrid } from './landing/MetricsGrid';
import { RoiCalculator } from './landing/RoiCalculator';
import { WorkflowSection } from './landing/WorkflowSection';

export const MarketingLandingPage = () => {
  const { t } = useTranslation();

  // La página de aterrizaje no muestra el disparador del panel de desarrollo.
  useEffect(() => hideDevPanelTrigger(), []);

  useEffect(() => {
    document.title = `SalePilot | ${t('marketing.heroEyebrow')}`;
  }, [t]);

  return (
    <div className="min-h-screen bg-[var(--color-surface)] text-[var(--color-text)] antialiased selection:bg-[var(--color-primary-light)] selection:text-[var(--color-primary)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-[var(--color-surface)] focus:px-4 focus:py-3 focus:font-bold focus:text-[var(--color-text)] focus:shadow-xl focus:ring-2 focus:ring-[var(--color-primary)]"
      >
        {t('common.skip_to_content')}
      </a>

      <LandingHeader />

      <main id="main-content">
        <HeroSection />
        <MetricsGrid />
        <BentoGridFeatures />
        <WorkflowSection />
        <RoiCalculator />
        <FaqSection />
        <FinalCtaBanner />
      </main>

      <LandingFooter />
    </div>
  );
};
