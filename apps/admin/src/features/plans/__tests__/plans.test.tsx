import { beforeEach, describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { SessionProvider } from '@/features/auth';
import { AppRoutes } from '@/app/App';
import { MOCK_PASSWORD, MOCK_TOTP_CODE } from '@/mocks/accounts';
import { resetPlansMock } from '@/mocks/plansHandlers';
import { setScenarios } from '@/mocks/scenarios';
import { ThemeProvider } from '@/shared/theme';
import { DESCRIPTOR_FEATURE_KEYS, DESCRIPTOR_LIMIT_KEYS, SCHEMA_FEATURE_KEYS, SCHEMA_LIMIT_KEYS } from '../api/planSchema';
import { diffPlan, valuesFromPlan } from '../lib/planForm';
import { previewPricing } from '../lib/planPricing';
import type { Plan } from '../api/planSchema';

const REASON = 'Ajuste de cupos tras medir el consumo real';

const type = async (element: HTMLElement, value: string): Promise<void> => {
  await act(async () => {
    fireEvent.change(element, { target: { value } });
  });
};
const click = async (element: HTMLElement): Promise<void> => {
  await act(async () => {
    fireEvent.click(element);
  });
};

const openAs = async (email: string, path: string): Promise<void> => {
  render(
    <ThemeProvider>
      <SessionProvider>
        <MemoryRouter initialEntries={[`/acceso?volver=${encodeURIComponent(path)}`]}>
          <AppRoutes />
        </MemoryRouter>
      </SessionProvider>
    </ThemeProvider>,
  );
  await type(await screen.findByLabelText(/^Correo/), email);
  await type(screen.getByLabelText(/^Contraseña/), MOCK_PASSWORD);
  await click(screen.getByRole('button', { name: 'Continuar' }));
  await type(await screen.findByLabelText(/Código de verificación/), MOCK_TOTP_CODE);
  await click(screen.getByRole('button', { name: 'Verificar y entrar' }));
};

describe('lógica de precios y formulario de planes', () => {
  it('la vista previa sigue la regla costo × 1,30 y × 1,50 con 20 % de descuento anual', () => {
    expect(previewPricing({ costCopMonth: 70_000, launchMultiplier: 1.3, regularMultiplier: 1.5, launchMonths: 3, annualDiscountPercent: 20 })).toEqual({
      launchPriceCopMonth: 91_000,
      regularPriceCopMonth: 136_500,
      priceCopYear: 1_201_200,
      regularPriceCopYear: 1_310_400,
    });
  });

  it('los descriptores cubren exactamente las claves del esquema', () => {
    expect([...DESCRIPTOR_LIMIT_KEYS].sort()).toEqual([...SCHEMA_LIMIT_KEYS].sort());
    expect([...DESCRIPTOR_FEATURE_KEYS].sort()).toEqual([...SCHEMA_FEATURE_KEYS].sort());
  });

  it('el resumen de cambios lista solo lo distinto', () => {
    const plan: Plan = {
      id: 'plan_pro',
      name: 'Plan Pro',
      costCopMonth: 70_000,
      launchPriceCopMonth: 91_000,
      regularPriceCopMonth: 136_500,
      priceCopYear: 1_201_200,
      regularPriceCopYear: 1_310_400,
      limits: { messages_month: 5_000, channels: 5, seats: 10, connectors: 5, ai_tokens: 10_000_000, import_rows_per_job: 50_000, bookings_month: 500, 'booking.professionals': 5 },
      features: {
        'channels.instagram': true,
        'bot.simulator': true,
        'bot.simulator.ai': true,
        'analytics.export': true,
        'store.assistant': true,
        'assistant.citations': true,
        'payments.in_chat': true,
        bookings: true,
        'bookings.recurrence': true,
        'bookings.waitlist': true,
        'bookings.deposits': true,
        'crm.pipeline': true,
        'connectors.custom_webhook': true,
      },
    };
    const commercial = { launchMultiplier: 1.3, regularMultiplier: 1.5, launchMonths: 3, annualDiscountPercent: 20, trialDays: 3, trialDataRetentionDays: 90 };
    const initial = valuesFromPlan(plan, commercial);
    const next = { ...initial, limits: { ...initial.limits, seats: 12 }, features: { ...initial.features, bookings: false } };
    const lines = diffPlan(initial, next, (value) => String(value));
    expect(lines.map((line) => [line.from, line.to])).toEqual([
      ['10', '12'],
      ['activada', 'desactivada'],
    ]);
  });
});

describe('Planes y límites (pantalla)', { timeout: 30_000 }, () => {
  beforeEach(() => {
    resetPlansMock();
    setScenarios(null);
  });

  it('lista los tres planes con su precio y permite abrir el editor', async () => {
    await openAs('super@salepilot.test', '/planes');
    expect(await screen.findByRole('heading', { level: 1, name: 'Planes y límites' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { level: 2, name: 'Plan Pro' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Plan Business' })).toBeInTheDocument();
    expect(screen.getByText(/91\.000/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Editar el Plan Pro' })).toBeInTheDocument();
  });

  it('guardar exige confirmar con un motivo y deja el aviso de éxito', async () => {
    await openAs('super@salepilot.test', '/planes/plan_pro');
    const seats = await screen.findByLabelText(/Puestos del equipo/);
    await type(seats, '12');
    await click(screen.getByRole('button', { name: 'Guardar cambios' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('Puestos del equipo: 10 → 12');
    const submit = screen.getByRole('button', { name: 'Guardar y aplicar' });
    expect(submit).toBeDisabled();
    await type(screen.getByLabelText(/Motivo del cambio/), REASON);
    await click(submit);
    expect(await screen.findByText(/Cambios guardados/)).toBeInTheDocument();
  });

  it('un rango inválido bloquea el guardado con un mensaje claro', async () => {
    await openAs('super@salepilot.test', '/planes/plan_pro');
    await type(await screen.findByLabelText(/Puestos del equipo/), '-3');
    expect(await screen.findByText(/Debe estar entre 0 y 10\.000\.000\.000/)).toBeInTheDocument();
    await click(screen.getByRole('button', { name: 'Guardar cambios' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('con el escenario de conflicto ofrece cargar la versión más reciente', async () => {
    await openAs('super@salepilot.test', '/planes/plan_pro');
    await type(await screen.findByLabelText(/Puestos del equipo/), '12');
    setScenarios('conflict');
    await click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await type(await screen.findByLabelText(/Motivo del cambio/), REASON);
    await click(screen.getByRole('button', { name: 'Guardar y aplicar' }));
    expect(await screen.findByText('Alguien cambió los planes mientras editabas')).toBeInTheDocument();
  });

  it('sin plans:write el editor es de solo lectura', async () => {
    await openAs('ops@salepilot.test', '/planes/plan_pro');
    expect(await screen.findByText('Tu rol puede ver este plan, pero no cambiarlo.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Guardar cambios' })).not.toBeInTheDocument();
    expect(screen.getByLabelText(/Puestos del equipo/)).toBeDisabled();
  });

  it('sin permiso de lectura no se muestra la sección', async () => {
    await openAs('design@salepilot.test', '/planes');
    expect(await screen.findByRole('heading', { level: 1, name: 'Sin permiso' })).toBeInTheDocument();
  });
});
