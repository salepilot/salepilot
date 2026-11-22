import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { PrivacyPage, TermsPage } from '@/app/pages/LegalDocumentPage';
import { env } from '@/shared/config/env';
import { LEGAL_CONTACT_DEFAULTS } from '@/shared/config/legalContact.defaults';

const renderPage = (page: ReactElement) => render(<MemoryRouter>{page}</MemoryRouter>);

describe('Documentos legales de la app: contacto, resumen e índice', () => {
  afterEach(() => {
    cleanup();
  });

  it('los valores por defecto del contacto son los acordados', () => {
    expect(LEGAL_CONTACT_DEFAULTS).toEqual({ address: 'Calle 89C No 20-36', phone: '+573134399464' });
    expect(env.VITE_LEGAL_ADDRESS.length).toBeGreaterThan(0);
    expect(env.VITE_LEGAL_PHONE.length).toBeGreaterThan(0);
  });

  it('los términos publican dirección y teléfono del Responsable sin marcadores sin resolver', () => {
    renderPage(<TermsPage />);
    const provider = document.getElementById('legal-provider');
    expect(provider).toHaveTextContent(env.VITE_LEGAL_ADDRESS);
    expect(provider).toHaveTextContent(env.VITE_LEGAL_PHONE);
    expect(document.body.textContent).not.toMatch(/\{\{/);
  });

  it('la privacidad publica el contacto y la conservación, con ids que describen su contenido', () => {
    renderPage(<PrivacyPage />);
    expect(document.getElementById('legal-controller')).toHaveTextContent(env.VITE_LEGAL_ADDRESS);
    expect(document.getElementById('legal-controller')).toHaveTextContent(env.VITE_LEGAL_PHONE);
    expect(document.getElementById('legal-rights')).toHaveTextContent(/derechos de los titulares/i);
    expect(document.getElementById('legal-retention')).toHaveTextContent(/conservación y supresión/i);
    expect(document.body.textContent).not.toMatch(/\{\{/);
  });

  it('los términos traen el resumen rápido con aviso de prevalencia y el índice sin viñetas duplicadas', () => {
    renderPage(<TermsPage />);
    const summary = screen.getByRole('complementary', { name: /resumen rápido/i });
    expect(summary).toHaveTextContent(/prevalece el texto completo/i);
    expect(summary).toHaveTextContent(/modelos propios/i);
    expect(summary).toHaveTextContent(/mientras el prestador sea persona natural no responsable de iva/i);
    const index = screen.getByRole('navigation', { name: /contenido/i });
    expect(index.querySelector('ol')).toHaveClass('list-none');
  });

  it('la privacidad no muestra el resumen de los términos', () => {
    renderPage(<PrivacyPage />);
    expect(screen.queryByRole('complementary', { name: /resumen rápido/i })).toBeNull();
  });
});
