// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import {
  AuthPageSkeleton,
  InternalPageSkeleton,
  LegalDocumentSkeleton,
  MarketingLandingSkeleton,
  StorefrontLegalPolicySkeleton,
  StorefrontPageSkeleton,
} from '@/app/components/PageSkeletons';

describe('page-specific loading skeletons', () => {
  afterEach(cleanup);

  it('uses an auth card skeleton rather than the internal dashboard layout', () => {
    const { container } = render(<AuthPageSkeleton />);
    const loadingRegion = container.querySelector('[aria-busy="true"]');

    expect(loadingRegion).not.toBeNull();
    expect(loadingRegion?.querySelector('.max-w-sm')).not.toBeNull();
    expect(loadingRegion?.querySelector('.max-w-5xl')).toBeNull();
    expect(loadingRegion?.querySelectorAll('[role="status"]').length).toBeGreaterThan(1);
  });

  it('uses a marketing page structure instead of the internal dashboard layout', () => {
    const { container } = render(<MarketingLandingSkeleton />);

    expect(container.querySelector('header')).not.toBeNull();
    expect(container.querySelector('main > section')).not.toBeNull();
    expect(container.querySelector('.max-w-5xl')).toBeNull();
  });

  it('matches the legal document title, notice, and section structure', () => {
    const { container } = render(<LegalDocumentSkeleton />);

    expect(container.querySelector('article > header')).not.toBeNull();
    expect(container.querySelectorAll('article section')).toHaveLength(5);
    expect(container.querySelector('.bg-\\[var\\(--color-warning-bg\\)\\]')).not.toBeNull();
  });

  it('uses separate structures for storefront and storefront legal policy loading', () => {
    const storefront = render(<StorefrontPageSkeleton />);
    expect(storefront.container.querySelector('header')).not.toBeNull();
    expect(storefront.container.querySelector('main')).not.toBeNull();
    storefront.unmount();

    const policy = render(<StorefrontLegalPolicySkeleton />);
    expect(policy.container.querySelector('.max-w-3xl')).not.toBeNull();
    expect(policy.container.querySelector('header')).toBeNull();
  });

  it('keeps the generic internal layout skeleton available for panel routes', () => {
    const { container } = render(<InternalPageSkeleton />);

    expect(container.querySelector('.max-w-5xl')).not.toBeNull();
  });
});
