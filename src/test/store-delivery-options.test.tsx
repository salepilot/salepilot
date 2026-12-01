import React from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { db } from '@/mocks/db';
import { DeliveryOptionsSection } from '@/features/store-settings/components/DeliveryOptionsSection';

const SLOW = { timeout: 12000 };

const renderSection = (canEdit = true) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <DeliveryOptionsSection canEdit={canEdit} />
    </QueryClientProvider>,
  );
};

const call = async (method: string, path: string, body?: unknown) => {
  const response = await fetch(`/api/v1${path}`, {
    method,
    headers: { 'content-type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return { status: response.status, body: (await response.json().catch(() => ({}))) as Record<string, unknown> };
};

describe('Opciones de entrega de la tienda (contrato 0.4.6)', () => {
  beforeEach(() => {
    db.reset();
  });

  it('el servidor simulado lista, valida y reemplaza las opciones, y la tienda ofrece solo las activas', async () => {
    const listed = await call('GET', '/store-settings/delivery-options');
    expect((listed.body['items'] as unknown[]).length).toBe(2);

    expect((await call('PUT', '/store-settings/delivery-options', { items: [{ name: '', costCop: 1, estimatedDays: '1', isEnabled: true }] })).status).toBe(422);
    expect((await call('PUT', '/store-settings/delivery-options', { items: Array.from({ length: 6 }, () => ({ name: 'x', costCop: 1, estimatedDays: '1', isEnabled: true })) })).status).toBe(422);

    const saved = await call('PUT', '/store-settings/delivery-options', {
      items: [
        { name: 'Recogida en tienda', costCop: 0, estimatedDays: 'Mismo día', isEnabled: true },
        { name: 'Apagada', costCop: 5000, estimatedDays: '1 día', isEnabled: false },
      ],
    });
    expect(saved.status).toBe(200);

    const settings = await call('GET', '/store-settings');
    const readiness = settings.body['readiness'] as { items: Array<{ key: string; isMet: boolean }> };
    expect(readiness.items.find((item) => item.key === 'delivery_method')?.isMet).toBe(true);

    await call('PUT', '/store-settings/delivery-options', { items: [{ name: 'Apagada', costCop: 5000, estimatedDays: '1 día', isEnabled: false }] });
    const after = await call('GET', '/store-settings');
    const afterReadiness = after.body['readiness'] as { items: Array<{ key: string; isMet: boolean }> };
    expect(afterReadiness.items.find((item) => item.key === 'delivery_method')?.isMet).toBe(false);
  });

  it('muestra las opciones, valida antes de enviar y guarda una nueva', async () => {
    renderSection();
    expect(await screen.findByDisplayValue('Envío nacional por transportadora', undefined, SLOW)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /agregar opción/i }));
    fireEvent.click(screen.getByRole('button', { name: /guardar opciones/i }));
    expect((await screen.findAllByText(/escribe un nombre de hasta 80 caracteres/i)).length).toBeGreaterThan(0);
    expect(db.storeDeliveryOptions).toHaveLength(2);

    const names = screen.getAllByLabelText(/^nombre/i);
    const costs = screen.getAllByLabelText(/^costo/i);
    const days = screen.getAllByLabelText(/^plazo de entrega/i);
    const last = names.length - 1;
    fireEvent.change(names[last] as HTMLElement, { target: { value: 'Recogida en tienda' } });
    fireEvent.change(costs[last] as HTMLElement, { target: { value: '0' } });
    fireEvent.change(days[last] as HTMLElement, { target: { value: 'Mismo día' } });
    fireEvent.click(screen.getByRole('button', { name: /guardar opciones/i }));

    expect(await screen.findByText(/opciones guardadas/i, undefined, SLOW)).toBeInTheDocument();
    await waitFor(() => expect(db.storeDeliveryOptions.map((option) => option.name)).toContain('Recogida en tienda'));
  });

  it('sin permiso solo se consulta y con 5 opciones no deja agregar más', async () => {
    renderSection(false);
    expect(await screen.findByText(/solo el propietario o la administración/i, undefined, SLOW)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /guardar opciones/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /agregar opción/i })).not.toBeInTheDocument();
  });

  it('con el tope de 5 opciones el botón de agregar queda desactivado', async () => {
    db.storeDeliveryOptions = Array.from({ length: 5 }, (_, index) => ({ id: `del_${index}`, name: `Opción ${index}`, costCop: 1000, estimatedDays: '2 días', isEnabled: true }));
    renderSection();
    expect(await screen.findByDisplayValue('Opción 4', undefined, SLOW)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /agregar opción/i })).toBeDisabled();
    expect(screen.getByText(/hasta 5 opciones/i)).toBeInTheDocument();
  });
});
