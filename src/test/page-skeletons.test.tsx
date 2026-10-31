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
    expect(loadingRegion?.querySelector('.max-w-md')).not.toBeNull();
    expect(loadingRegion?.querySelector('.max-w-5xl')).toBeNull();
    // Un solo anuncio de carga: el contenedor; los bloques del esqueleto son decorativos.
    expect(loadingRegion).toHaveAttribute('role', 'status');
    expect(loadingRegion?.querySelectorAll('[role="status"]').length).toBe(0);
    expect(loadingRegion?.querySelectorAll('[aria-hidden="true"]').length).toBeGreaterThan(1);
  });

  it('uses a marketing page structure instead of the internal dashboard layout', () => {
    const { container } = render(<MarketingLandingSkeleton />);
    const loadingRegion = container.querySelector('[aria-busy="true"]');

    expect(container.querySelector('header')).not.toBeNull();
    expect(container.querySelector('footer')).not.toBeNull();
    // Héroe, métricas, plataforma, cómo funciona, calculadora, FAQ y cierre: las siete secciones reales.
    expect(container.querySelectorAll('main > section')).toHaveLength(7);
    expect(container.querySelector('.max-w-5xl')).toBeNull();
    // Un solo anuncio de carga: el contenedor; los bloques son decorativos.
    expect(loadingRegion).toHaveAttribute('role', 'status');
    expect(loadingRegion?.querySelectorAll('[role="status"]').length).toBe(0);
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

    expect(container.querySelector('.max-w-7xl')).not.toBeNull();
  });
});
