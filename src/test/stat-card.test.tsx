import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { StatCard } from '@/shared/ui';
import { toMetricCurrency, toMetricNumber } from '@/shared/i18n';

describe('StatCard', () => {
  it('muestra una métrica de vitrina con icono, valor, etiqueta y descripción', () => {
    render(
      <StatCard
        layout="showcase"
        tone="success"
        icon={<span data-testid="metric-icon" />}
        value="+140%"
        label="Conversión en chats"
        description="Mayor tasa de cierre."
      />
    );

    expect(screen.getByRole('heading', { name: 'Conversión en chats' })).toBeInTheDocument();
    expect(screen.getByText('+140%')).toBeInTheDocument();
    expect(screen.getByText('Mayor tasa de cierre.')).toBeInTheDocument();
    expect(screen.getByTestId('metric-icon')).toBeInTheDocument();
  });

  it('muestra una tendencia con tono positivo y texto accesible', () => {
    render(
      <StatCard
        layout="inline"
        label="Tiempo de respuesta"
        value="42 s"
        trend={{
          value: '23,6 %',
          direction: 'down',
          sentiment: 'good',
          caption: 'frente al periodo anterior',
          srLabel: 'baja 23,6 % frente al periodo anterior',
        }}
      />
    );

    const accessibleTrend = screen.getByText('baja 23,6 % frente al periodo anterior');
    expect(accessibleTrend.closest('p')?.className).toContain('success');
  });

  it('reutiliza el mismo componente para una proyección centrada', () => {
    render(
      <StatCard
        layout="centered"
        tone="warning"
        valueSize="sm"
        icon={<span data-testid="projection-icon" />}
        value="$1.320.000"
        label="Ventas recuperadas"
      />
    );

    expect(screen.getByText('$1.320.000')).toBeInTheDocument();
    expect(screen.getByText('Ventas recuperadas')).toBeInTheDocument();
    expect(screen.getByTestId('projection-icon')).toBeInTheDocument();
  });

  it('mantiene el estado de carga con dimensiones estables', () => {
    const { container } = render(<StatCard label="Cargando" value="—" isLoading />);

    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(screen.queryByText('Cargando')).toBeNull();
  });

  it('abrevia cifras grandes, aísla el símbolo y conserva el valor exacto', () => {
    render(<StatCard layout="showcase" label="Ventas (COP)" metric={toMetricCurrency(4_238_000)} />);

    const value = screen.getByTitle('$ 4.238.000');
    expect(value).toHaveTextContent(/4,2\s*M/);
    expect(within(value).getByText('$')).toBeInTheDocument();
    // El valor completo llega a lectores de pantalla aunque la cifra visible esté abreviada.
    expect(screen.getByText('$ 4.238.000')).toHaveClass('sr-only');
  });

  it('muestra la cifra completa por debajo del umbral y no la duplica', () => {
    render(<StatCard layout="showcase" label="Ventas (COP)" metric={toMetricCurrency(423_800)} />);

    expect(screen.getByTitle('$ 423.800')).toHaveTextContent(/423\.800/);
    expect(screen.queryByText('$ 423.800')).toBeNull();
  });

  it('coloca la etiqueta antes de la cifra en el orden del documento', () => {
    render(<StatCard layout="showcase" label="Conversaciones" value="60" />);

    const heading = screen.getByRole('heading', { level: 3, name: 'Conversaciones' });
    const value = screen.getByText('60');
    expect(heading.compareDocumentPosition(value) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('abrevia números enteros desde el millón', () => {
    expect(toMetricNumber(999_999).compact).toBe(false);
    expect(toMetricNumber(1_000_000).display.replace(/\u00a0/g, ' ')).toBe('1 M');
  });
});
