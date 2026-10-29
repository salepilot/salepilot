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
    expect(screen.getByRole('heading', { level: 2, name: t('marketing.finalTitle') })).toBeDefined();
    expect(screen.getByRole('heading', { level: 3, name: t('marketing.conversationsTitle') })).toBeDefined();
    expect(screen.getByRole('heading', { level: 3, name: t('marketing.catalogTitle') })).toBeDefined();
    expect(screen.getByRole('heading', { level: 3, name: t('marketing.ordersTitle') })).toBeDefined();
    expect(screen.getByRole('heading', { level: 3, name: t('marketing.assistantTitle') })).toBeDefined();

    const accountLinks = screen.getAllByRole('link', { name: t('marketing.createAccount') });
    expect(accountLinks).toHaveLength(2);
    // En local (localhost) el panel comparte origen con la landing servida en /landing.
    expect(accountLinks[0].getAttribute('href')).toBe(`${window.location.origin}/signup`);
  });
});
