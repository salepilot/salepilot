// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { axe } from 'jest-axe';
import { MarketingLandingPage } from '@/app/pages/MarketingLandingPage';
import { t } from '@/shared/i18n';

import { ThemeProvider } from '@/shared/theme';

const renderLanding = () => {
  Object.defineProperty(window, 'location', {
    value: new URL('http://salepilot.localhost:3000/'),
    writable: true,
  });
  return render(
    <ThemeProvider>
      <MarketingLandingPage />
    </ThemeProvider>
  );
};

describe('MarketingLandingPage', () => {
  afterEach(cleanup);

  it('presents the app platform and sends account actions to the panel host', () => {
    renderLanding();

    expect(screen.getByRole('heading', { level: 1, name: t('marketing.heroTitle') })).toBeDefined();
    expect(screen.getByRole('heading', { level: 3, name: t('marketing.conversationsTitle') })).toBeDefined();
    expect(screen.getByRole('heading', { level: 3, name: t('marketing.catalogTitle') })).toBeDefined();
    expect(screen.getByRole('heading', { level: 3, name: t('marketing.ordersTitle') })).toBeDefined();
    expect(screen.getByRole('heading', { level: 3, name: t('marketing.assistantTitle') })).toBeDefined();

    const accountLinks = screen.getAllByRole('link', { name: t('marketing.createAccount') });
    expect(accountLinks).toHaveLength(3);
    for (const link of accountLinks) {
      expect(link.getAttribute('href')).toContain('/signup');
      expect(link.getAttribute('href')).toContain('app.localhost');
    }
  });

  it('nombra cada sección y navega en el mismo orden en que aparecen', () => {
    renderLanding();

    const regions = [
      t('marketing.metricsTitle'),
      t('marketing.platformTitle'),
      t('marketing.workflowTitle'),
      t('marketing.calcTitle'),
      t('marketing.faqTitle'),
      t('marketing.finalTitle'),
    ];
    for (const name of regions) {
      expect(screen.getByRole('region', { name })).toBeDefined();
    }

    const headerNav = screen.getByRole('navigation', { name: t('marketing.navLabel') });
    const labels = within(headerNav)
      .getAllByRole('link')
      .map((link) => link.textContent);
    expect(labels).toEqual([
      t('marketing.navMetrics'),
      t('marketing.navPlatform'),
      t('marketing.navHowItWorks'),
      t('marketing.navCalculator'),
      t('marketing.navFaq'),
    ]);
  });

  it('permite pausar y reanudar la demostración con un botón real', () => {
    renderLanding();

    const pause = screen.getByRole('button', { name: t('marketing.previewPause') });
    fireEvent.click(pause);

    expect(screen.getByRole('button', { name: t('marketing.previewResume') })).toBeDefined();
    expect(screen.getAllByText(t('marketing.flowPaused')).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: t('marketing.previewResume') }));
    expect(screen.getByRole('button', { name: t('marketing.previewPause') })).toBeDefined();
  });

  it('no tiene violaciones automáticas de accesibilidad (axe)', async () => {
    const { container } = renderLanding();

    expect((await axe(container)).violations).toEqual([]);
  }, 30_000);
});
