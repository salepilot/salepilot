/// <reference types="@testing-library/jest-dom" />
// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { TermsPage } from '@/app/pages/LegalDocumentPage';
import { OfflinePage } from '@/app/pages/OfflinePage';

describe('Auditoría de páginas de apoyo (O5)', () => {
  afterEach(() => {
    cleanup();
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
  });

  it('el documento legal tiene índice, anclas y volver arriba', () => {
    render(
      <MemoryRouter>
        <TermsPage />
      </MemoryRouter>,
    );

    expect(screen.getByRole('navigation', { name: /contenido/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /identificación del prestador/i })).toHaveAttribute('href', '#legal-scope');
    expect(document.getElementById('legal-scope')).toHaveAttribute('aria-labelledby', 'legal-scope-title');
    expect(screen.getByRole('link', { name: /volver arriba/i })).toHaveAttribute('href', '#documento-legal');
  });

  it('sin conexión muestra el estado, enfoca el h1 y permite reintentar', () => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });

    render(
      <MemoryRouter>
        <OfflinePage />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { level: 1, name: /sin conexión a internet/i })).toHaveFocus();
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reintentar/i })).toBeInTheDocument();
  });
});
