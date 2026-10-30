/// <reference types="@testing-library/jest-dom" />
// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LinkButton } from '@/shared/ui';

describe('LinkButton', () => {
  afterEach(cleanup);

  it('usa un enlace del enrutador para rutas internas', () => {
    render(<MemoryRouter><LinkButton to="/catalog">Catálogo</LinkButton></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'Catálogo' })).toHaveAttribute('href', '/catalog');
  });

  it('usa un <a> con la misma apariencia para URLs absolutas de otro host', () => {
    render(<MemoryRouter><LinkButton to="https://app.salepilot.co/signup" variant="outline">Crear cuenta</LinkButton></MemoryRouter>);
    const link = screen.getByRole('link', { name: 'Crear cuenta' });
    expect(link).toHaveAttribute('href', 'https://app.salepilot.co/signup');
    expect(link.className).toMatch(/min-h|rounded/);
  });
});
