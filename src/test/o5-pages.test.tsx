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
    expect(screen.getByRole('link', { name: /identificación del prestador/i })).toHaveAttribute('href', '#legal-scope');
    expect(document.getElementById('legal-scope')).toHaveAttribute('aria-labelledby', 'legal-scope-title');
    expect(screen.getByRole('link', { name: /volver arriba/i })).toHaveAttribute('href', '#documento-legal');
    expect(screen.queryByRole('link', { name: /volver al registro/i })).toBeNull();
    expect(screen.getByRole('button', { name: /volver a la página anterior/i })).toBeInTheDocument();
  });
});
