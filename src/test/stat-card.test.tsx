import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StatCard } from '@/shared/ui';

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
});
