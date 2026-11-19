/// <reference types="@testing-library/jest-dom" />
// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { TermsPage } from '@/app/pages/LegalDocumentPage';

describe('Auditoría de páginas de apoyo (O5)', () => {
  afterEach(() => {
    cleanup();
  });

  it('el documento legal tiene índice, anclas y volver arriba', () => {
    render(
      <MemoryRouter>
        <TermsPage />
      </MemoryRouter>,
    );

    expect(screen.getByRole('navigation', { name: /contenido/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /prestador, partes y aceptación/i })).toHaveAttribute('href', '#legal-provider');
    expect(document.getElementById('legal-provider')).toHaveAttribute('aria-labelledby', 'legal-provider-title');
    expect(screen.getAllByRole('link').filter((link) => link.getAttribute('href')?.startsWith('#legal-'))).toHaveLength(14);
    expect(screen.getByRole('link', { name: /volver arriba/i })).toHaveAttribute('href', '#documento-legal');
    expect(screen.queryByRole('link', { name: /volver al registro/i })).toBeNull();
    expect(screen.getByRole('button', { name: /volver a la página anterior/i })).toBeInTheDocument();
  });
});
