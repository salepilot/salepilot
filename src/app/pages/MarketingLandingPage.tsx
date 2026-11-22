import { useTranslation } from '@/shared/i18n';
import { authPath, usePageTitle } from '@/shared/navigation';
import { CookieConsentManager } from '@/shared/consent/CookieConsentManager';
import { BackToTopButton } from '@/shared/ui';
import { AiTrustSection } from './landing/AiTrustSection';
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

  usePageTitle(t('marketing.pageTitle'));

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
        <AiTrustSection />
        <WorkflowSection />
        <RoiCalculator />
        <FaqSection />
        <FinalCtaBanner />
      </main>

      <LandingFooter />
      <BackToTopButton />

      <CookieConsentManager
        policyLink={
          <a href={authPath.privacy()} className="font-medium text-[var(--color-primary)] underline underline-offset-2">
            {t('marketing.privacy')}
          </a>
        }
      />
    </div>
  );
};
