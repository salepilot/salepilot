/// <reference types="@testing-library/jest-dom" />
// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LegalCenterPage } from '@/app/pages/LegalCenterPage';
import { LEGAL_COUNTRIES } from '@/app/pages/legalCenter.constants';
import { SUPPORTED_SALES_COUNTRIES } from '@/shared/commerce/legal';
import { AUTH_ROUTE } from '@/shared/navigation';

describe('Centro legal', () => {
  afterEach(() => {
    cleanup();
  });

  const renderPage = () =>
    render(
      <MemoryRouter>
        <LegalCenterPage />
      </MemoryRouter>,
    );

  it('cubre exactamente los países con matriz normativa', () => {
    expect(LEGAL_COUNTRIES.map((country) => country.code)).toEqual([...SUPPORTED_SALES_COUNTRIES]);
  });

  it('enlaza los documentos de la app y muestra una tarjeta por país', () => {
    renderPage();

    expect(screen.getByRole('heading', { level: 1, name: /centro legal/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /leer los términos del servicio/i })).toHaveAttribute('href', AUTH_ROUTE.terms);
    expect(screen.getByRole('link', { name: /leer la política de datos/i })).toHaveAttribute('href', AUTH_ROUTE.privacy);

    const countries = screen.getByRole('region', { name: /países y autoridades/i });
    expect(within(countries).getAllByRole('heading', { level: 3 })).toHaveLength(SUPPORTED_SALES_COUNTRIES.length);
  });

  it('los enlaces a autoridades son externos, seguros y a https', () => {
    renderPage();

    const external = screen.getAllByRole('link').filter((link) => link.getAttribute('target') === '_blank');
    expect(external).toHaveLength(LEGAL_COUNTRIES.flatMap((country) => country.links).length);
    for (const link of external) {
      expect(link.getAttribute('href')).toMatch(/^https:\/\//);
      expect(link.getAttribute('rel')).toContain('noopener');
    }
  });
});
