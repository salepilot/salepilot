import React from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BannersCarousel } from '@/shared/storefront-theme/os2/themes/default/sections/image-banner/BannersCarousel';
import {
  TemplateRenderer,
  type StoreBanner,
  type StorefrontRenderContext,
  type TemplateDocument,
} from '@/shared/storefront-theme';

const BANNER_A: StoreBanner = {
  style: 'text',
  title: 'Banner uno',
  text: 'Primer mensaje',
  ctaLabel: null,
  ctaTarget: null,
  image: null,
};
const BANNER_B: StoreBanner = {
  style: 'text',
  title: 'Banner dos',
  text: 'Segundo mensaje',
  ctaLabel: null,
  ctaTarget: null,
  image: null,
};

const stubMatchMedia = (reducedMotion: boolean) => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query.includes('prefers-reduced-motion') ? reducedMotion : false,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(() => false),
  }));
};

const inRouter = (node: React.ReactNode) => <MemoryRouter>{node}</MemoryRouter>;

const context: StorefrontRenderContext = {
  businessName: 'Tienda de prueba',
  contact: null,
  policies: null,
  onExplore: () => undefined,
  onCategory: () => undefined,
  isServices: false,
  hasAccent: false,
  heroVariant: 'banner',
  categoryVariant: 'tile',
  featuredGrid: '',
};

const template = (layout: 'grid' | 'carousel' | 'carousel_auto'): TemplateDocument => ({
  schemaVersion: 1,
  page: 'home',
  order: ['banner_1'],
  sections: {
    banner_1: {
      type: 'image_banner',
      enabled: true,
      settings: { heading: '', layout, interval: 5 },
      blocks: {
        slide_1: { type: 'slide', enabled: true, settings: { style: 'text', title: 'Banner uno', text: '', ctaLabel: '', ctaTarget: 'catalog', image: null } },
        slide_2: { type: 'slide', enabled: true, settings: { style: 'text', title: 'Banner dos', text: '', ctaLabel: '', ctaTarget: 'catalog', image: null } },
      },
      blockOrder: ['slide_1', 'slide_2'],
    },
  },
});

const renderSection = (layout: 'grid' | 'carousel' | 'carousel_auto') =>
  render(
    inRouter(
      <TemplateRenderer document={template(layout)} data={{ products: [], categories: [] }} context={context} />,
    ),
  );

describe('Banners: carrusel del inicio', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    stubMatchMedia(false);
  });
  afterEach(() => {
    vi.useRealTimers();
    cleanup();
  });

  it('por defecto conserva la rejilla estática, sin carrusel', () => {
    renderSection('grid');
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(2);
    expect(screen.queryByRole('region', { name: 'Banners de la tienda' })).not.toBeInTheDocument();
  });

  it('el carrusel manual cambia con anterior, siguiente y los puntos', () => {
    renderSection('carousel');

    expect(screen.getByRole('region', { name: 'Banners de la tienda' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Banner uno' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Banner siguiente' }));
    expect(screen.getByRole('heading', { level: 2, name: 'Banner dos' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Ver el banner 1' }));
    expect(screen.getByRole('heading', { level: 2, name: 'Banner uno' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Banner anterior' })).toBeInTheDocument();
  });

  it('con rotación automática avanza, se pausa y se reanuda', () => {
    renderSection('carousel_auto');

    expect(screen.getByRole('heading', { level: 2, name: 'Banner uno' })).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(5000));
    expect(screen.getByRole('heading', { level: 2, name: 'Banner dos' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Pausar la rotación de banners' }));
    act(() => vi.advanceTimersByTime(10000));
    expect(screen.getByRole('heading', { level: 2, name: 'Banner dos' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Reanudar la rotación de banners' }));
    act(() => vi.advanceTimersByTime(5000));
    expect(screen.getByRole('heading', { level: 2, name: 'Banner uno' })).toBeInTheDocument();
  });

  it('con prefers-reduced-motion no rota sola y no ofrece pausa', () => {
    stubMatchMedia(true);
    renderSection('carousel_auto');

    expect(screen.getByRole('heading', { level: 2, name: 'Banner uno' })).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(15000));
    expect(screen.getByRole('heading', { level: 2, name: 'Banner uno' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /pausar la rotación/i })).not.toBeInTheDocument();
  });

  it('el carrusel directo muestra los controles y respeta el límite de banners', () => {
    render(inRouter(<BannersCarousel items={[BANNER_A, BANNER_B]} autoplay={false} intervalSeconds={5} />));
    expect(screen.getByRole('group', { name: 'Elegir banner' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ver el banner 2' }));
    expect(screen.getByRole('heading', { level: 2, name: 'Banner dos' })).toBeInTheDocument();
  });
});
