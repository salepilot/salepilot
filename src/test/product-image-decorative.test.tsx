// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ProductImage } from '@/shared/ui/commerce/atoms/ProductImage';

describe('ProductImage decorativa', () => {
  it('anuncia la imagen con su nombre por defecto', () => {
    render(<ProductImage src="/a.png" alt="Sonajero" />);
    expect(screen.getByRole('img', { name: 'Sonajero' })).toBeInTheDocument();
  });

  it('con decorative queda sin nombre para no repetir el enlace del título', () => {
    const { container } = render(<ProductImage src="/a.png" alt="Sonajero" decorative />);
    expect(container.querySelector('img')?.getAttribute('alt')).toBe('');
    expect(screen.queryByRole('img', { name: 'Sonajero' })).toBeNull();
  });
});
