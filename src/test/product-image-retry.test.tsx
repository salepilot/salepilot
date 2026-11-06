import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ProductImage } from '@/shared/ui/commerce/atoms/ProductImage';

afterEach(() => cleanup());

describe('ProductImage: reintento al cambiar de imagen', () => {
  it('si la imagen falla muestra el aviso con su texto alternativo', () => {
    render(<ProductImage src="blob:caducada" alt="Portada" />);
    fireEvent.error(screen.getByRole('img', { name: 'Portada' }));
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByText('Portada')).toBeInTheDocument();
  });

  it('al cambiar la dirección (p. ej. al guardar, de la URL temporal a la del servidor) vuelve a intentar', () => {
    const { rerender } = render(<ProductImage src="blob:caducada" alt="Portada" />);
    fireEvent.error(screen.getByRole('img', { name: 'Portada' }));
    rerender(<ProductImage src="https://placehold.co/1600x900?text=hero.webp" alt="Portada" />);
    expect(screen.getByRole('img', { name: 'Portada' })).toHaveAttribute('src', 'https://placehold.co/1600x900?text=hero.webp');
  });

  it('si vuelve a fallar con la nueva dirección, muestra el aviso otra vez', () => {
    const { rerender } = render(<ProductImage src="a.png" alt="Portada" />);
    fireEvent.error(screen.getByRole('img', { name: 'Portada' }));
    rerender(<ProductImage src="b.png" alt="Portada" />);
    fireEvent.error(screen.getByRole('img', { name: 'Portada' }));
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });
});
