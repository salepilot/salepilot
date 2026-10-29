// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MarketingLandingPage } from '@/app/pages/MarketingLandingPage';
import { t } from '@/shared/i18n';

import { ThemeProvider } from '@/shared/theme';

describe('MarketingLandingPage', () => {
  afterEach(cleanup);

  it('presents the app platform and sends account actions to the panel host', () => {
    Object.defineProperty(window, 'location', {
      value: new URL('http://salepilot.localhost:3000/'),
      writable: true,
    });
    render(
      <ThemeProvider>
        <MarketingLandingPage />
      </ThemeProvider>
    );

    expect(screen.getByRole('heading', { level: 1, name: t('marketing.heroTitle') })).toBeDefined();
    expect(screen.getByRole('heading', { level: 2, name: t('marketing.platformTitle') })).toBeDefined();
    expect(screen.getByRole('heading', { level: 2, name: t('marketing.workflowTitle') })).toBeDefined();
    expect(screen.getByRole('heading', { level: 2, name: t('marketing.finalTitle') })).toBeDefined();
    expect(screen.getByRole('heading', { level: 3, name: t('marketing.conversationsTitle') })).toBeDefined();
    expect(screen.getByRole('heading', { level: 3, name: t('marketing.catalogTitle') })).toBeDefined();
    expect(screen.getByRole('heading', { level: 3, name: t('marketing.ordersTitle') })).toBeDefined();
    expect(screen.getByRole('heading', { level: 3, name: t('marketing.assistantTitle') })).toBeDefined();

    // Check new sections: Metrics, Calculator, FAQ
    expect(screen.getByRole('heading', { level: 2, name: t('marketing.metricsTitle') })).toBeDefined();
    expect(screen.getByRole('heading', { level: 2, name: t('marketing.calcTitle') })).toBeDefined();
    expect(screen.getByRole('heading', { level: 2, name: t('marketing.faqTitle') })).toBeDefined();

    const accountLinks = screen.getAllByRole('link', { name: t('marketing.createAccount') });
    expect(accountLinks).toHaveLength(2);
    expect(accountLinks[0].getAttribute('href')).toContain('/signup');
    expect(accountLinks[0].getAttribute('href')).toContain('app.localhost');
  });
});
