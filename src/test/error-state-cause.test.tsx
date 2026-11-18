// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ApiError } from '@/shared/api/client';
import { ErrorState } from '@/shared/ui/molecules/ErrorState';

const OWN_MESSAGE = 'No pudimos cargar tus pedidos.';
const apiError = (status: number): ApiError => new ApiError(status, 'codigo', 'mensaje crudo del servidor', 'req_causa');

describe('ErrorState: un mensaje propio no oculta la causa', () => {
  it.each([
    [403, 'No tienes permiso para ver esto.'],
    [429, 'Hiciste muchas solicitudes seguidas. Espera un momento e intenta de nuevo.'],
    [500, 'Estamos teniendo un problema de nuestro lado. Intenta de nuevo en unos minutos.'],
    [503, 'Estamos teniendo un problema de nuestro lado. Intenta de nuevo en unos minutos.'],
  ])('con un %i muestra el texto de la causa y no el propio', (status, expected) => {
    render(<ErrorState message={OWN_MESSAGE} error={apiError(status)} />);
    expect(screen.getByText(expected)).toBeInTheDocument();
    expect(screen.queryByText(OWN_MESSAGE)).not.toBeInTheDocument();
  });

  it.each([404, 409, 422])('con un %i conserva el mensaje propio, que explica la situación concreta', (status) => {
    render(<ErrorState message={OWN_MESSAGE} error={apiError(status)} />);
    expect(screen.getByText(OWN_MESSAGE)).toBeInTheDocument();
  });

  it('sin error (por ejemplo, un fallo de validación local) conserva el mensaje propio', () => {
    render(<ErrorState message={OWN_MESSAGE} />);
    expect(screen.getByText(OWN_MESSAGE)).toBeInTheDocument();
  });

  it('nunca muestra el mensaje crudo del servidor y siempre deja el identificador de la solicitud', () => {
    render(<ErrorState message={OWN_MESSAGE} error={apiError(500)} />);
    expect(screen.queryByText('mensaje crudo del servidor')).not.toBeInTheDocument();
    expect(screen.getByText(/req_causa/)).toBeInTheDocument();
  });

  it('el título propio se conserva: dice qué falló; el mensaje dice por qué', () => {
    render(<ErrorState title="No se pudieron cargar los pedidos" message={OWN_MESSAGE} error={apiError(403)} />);
    expect(screen.getByRole('heading', { name: 'No se pudieron cargar los pedidos' })).toBeInTheDocument();
    expect(screen.getByText('No tienes permiso para ver esto.')).toBeInTheDocument();
  });
});
