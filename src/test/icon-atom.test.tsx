// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { Search, ShoppingBag } from 'lucide-react';
import { Icon } from '@/shared/ui/atoms/Icon';

describe('Átomo: Icon (Iconografía funcional)', () => {
  it('renderiza un icono de Lucide pasado por componente directo (prop icon)', () => {
    const { container } = render(<Icon icon={Search} data-testid="search-icon" />);
    const svg = container.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute('aria-hidden')).toBe('true');
  });

  it('renderiza un icono de Lucide por nombre en PascalCase (prop name)', () => {
    const { container } = render(<Icon name="ShoppingBag" />);
    const svg = container.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute('aria-hidden')).toBe('true');
  });

  it('aplica las clases de tamaño semántico y valores por defecto minimalistas', () => {
    const { container: cSm } = render(<Icon icon={Search} size="sm" />);
    const svgSm = cSm.querySelector('svg');
    expect(svgSm?.classList.contains('w-4')).toBe(true);
    expect(svgSm?.classList.contains('h-4')).toBe(true);
    expect(svgSm?.getAttribute('stroke-width')).toBe('1.75');

    const { container: cLg } = render(<Icon icon={Search} size="lg" />);
    const svgLg = cLg.querySelector('svg');
    expect(svgLg?.classList.contains('w-6')).toBe(true);
    expect(svgLg?.classList.contains('h-6')).toBe(true);
  });

  it('soporta tamaño numérico en píxeles', () => {
    const { container } = render(<Icon icon={Search} size={28} />);
    const svg = container.querySelector('svg');
    expect(svg?.getAttribute('width')).toBe('28');
    expect(svg?.getAttribute('height')).toBe('28');
  });

  it('aplica variantes semánticas de color conforme a los tokens de tema', () => {
    const { container: cMuted } = render(<Icon icon={Search} variant="muted" />);
    expect(cMuted.querySelector('svg')?.getAttribute('class')).toContain('text-[var(--color-text-muted)]');

    const { container: cPrimary } = render(<Icon icon={Search} variant="primary" />);
    expect(cPrimary.querySelector('svg')?.getAttribute('class')).toContain('text-[var(--color-primary)]');

    const { container: cSuccess } = render(<Icon icon={Search} variant="success" />);
    expect(cSuccess.querySelector('svg')?.getAttribute('class')).toContain('text-[var(--color-success-text)]');
  });

  it('garantiza accesibilidad (WCAG 2.2 AA) cuando se provee aria-label', () => {
    render(<Icon icon={Search} aria-label="Buscar productos" />);
    const accessibleIcon = screen.getByRole('img', { name: 'Buscar productos' });
    expect(accessibleIcon).toBeDefined();
    expect(accessibleIcon.getAttribute('aria-hidden')).toBeNull();
  });

  it('renderiza el elemento <title> nativo cuando se provee prop title', () => {
    const { container } = render(<Icon icon={ShoppingBag} title="Carrito de compras" />);
    const titleElement = container.querySelector('title');
    expect(titleElement).not.toBeNull();
    expect(titleElement?.textContent).toBe('Carrito de compras');
  });

  it('reenvía la referencia ref al elemento SVG subyacente', () => {
    const ref = React.createRef<SVGSVGElement>();
    render(<Icon ref={ref} icon={Search} />);
    expect(ref.current).toBeInstanceOf(SVGSVGElement);
  });

  it('renderiza SVG children si no se pasa componente de Lucide ni nombre', () => {
    const { container } = render(
      <Icon aria-label="Icono personalizado">
        <circle cx="12" cy="12" r="10" />
      </Icon>
    );
    const svg = container.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg?.querySelector('circle')).not.toBeNull();
  });
});
