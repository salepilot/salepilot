// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MarketingLandingPage } from '@/app/pages/MarketingLandingPage';
import { t } from '@/shared/i18n';

describe('MarketingLandingPage', () => {
  afterEach(cleanup);

  it('presents the app platform and sends account actions to the panel host', () => {
    render(<MarketingLandingPage />);

    expect(screen.getByRole('heading', { level: 1, name: t('marketing.heroTitle') })).toBeDefined();
    expect(screen.getByRole('heading', { level: 2, name: t('marketing.platformTitle') })).toBeDefined();
    expect(screen.getByRole('heading', { level: 2, name: t('marketing.workflowTitle') })).toBeDefined();

    const accountLinks = screen.getAllByRole('link', { name: t('marketing.createAccount') });
    expect(accountLinks).toHaveLength(2);
    expect(accountLinks[0].getAttribute('href')).toContain('/signup');
    expect(accountLinks[0].getAttribute('href')).toContain('app.localhost');
  });
});
