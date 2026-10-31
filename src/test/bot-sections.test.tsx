// @vitest-environment jsdom

import React from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BotConfigForm } from '@/features/bot/components/BotConfigForm';
import { botConfigViewModel } from './botTestFixtures';
import { TestDataRouter } from './TestDataRouter';

const renderForm = () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <TestDataRouter initialEntries={['/bots/config']}>
      <QueryClientProvider client={queryClient}>
        <BotConfigForm initialConfig={botConfigViewModel} userRole="owner" />
      </QueryClientProvider>
    </TestDataRouter>,
  );
};

const openTab = (label: RegExp) => fireEvent.click(screen.getByRole('tab', { name: label }));

describe('Secciones de la configuración del bot', () => {
  it('permite abrir y cerrar días del horario y cambiar sus horas', () => {
    renderForm();
    openTab(/2\. Reglas del negocio/i);

    const monday = screen.getByRole('checkbox', { name: 'Lunes' });
    expect(monday).toBeChecked();

    fireEvent.click(monday);
    expect(monday).not.toBeChecked();
    expect(screen.getByLabelText(/Hora de apertura del lunes/i)).toBeDisabled();

    fireEvent.click(monday);
    expect(screen.getByLabelText(/Hora de apertura del lunes/i)).toHaveValue('08:00');

    fireEvent.change(screen.getByLabelText(/Hora de cierre del lunes/i), { target: { value: '17:30' } });
    expect(screen.getByLabelText(/Hora de cierre del lunes/i)).toHaveValue('17:30');
  });

  it('edita una respuesta rápida, la elimina y deshace la eliminación', () => {
    renderForm();
    openTab(/4\. Respuestas y plantillas/i);

    fireEvent.click(screen.getByRole('button', { name: /Editar la respuesta rápida \/edad/i }));
    fireEvent.change(screen.getByLabelText(/Texto de la respuesta/i), { target: { value: '¿Qué edad tiene quien recibe el regalo?' } });
    fireEvent.click(screen.getByRole('button', { name: /Guardar respuesta/i }));

    expect(screen.getByText('¿Qué edad tiene quien recibe el regalo?')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Eliminar la respuesta rápida \/edad/i }));
    expect(screen.getByText(/Eliminaste la respuesta \/edad/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Deshacer/i }));
    expect(screen.getByText('¿Qué edad tiene quien recibe el regalo?')).toBeInTheDocument();
  });

  it('crea y edita una plantilla sin tocar el estado de aprobación', () => {
    renderForm();
    openTab(/4\. Respuestas y plantillas/i);

    fireEvent.change(screen.getByLabelText(/Nombre de la plantilla/i), { target: { value: 'nueva_plantilla' } });
    fireEvent.change(screen.getByLabelText(/Categoría/i), { target: { value: 'UTILITY' } });
    fireEvent.change(screen.getByLabelText(/^Contenido$/i), { target: { value: 'Tu pedido está listo.' } });
    fireEvent.click(screen.getByRole('button', { name: /Agregar plantilla/i }));

    expect(screen.getByText('nueva_plantilla')).toBeInTheDocument();
    // Las plantillas nuevas quedan en revisión, nunca aprobadas por el panel.
    expect(screen.getAllByText(/En revisión/i)).toHaveLength(2);

    fireEvent.click(screen.getByRole('button', { name: /Editar la plantilla nueva_plantilla/i }));
    fireEvent.change(screen.getByLabelText(/Nombre de la plantilla/i), { target: { value: 'plantilla_editada' } });
    fireEvent.click(screen.getByRole('button', { name: /Guardar plantilla/i }));

    expect(screen.getByText('plantilla_editada')).toBeInTheDocument();
  });

  it('agrega una fecha especial al horario del bot', () => {
    renderForm();
    openTab(/2\. Reglas del negocio/i);

    fireEvent.change(screen.getByLabelText(/^Fecha$/i), { target: { value: '2026-12-24' } });
    fireEvent.change(screen.getByLabelText(/^Motivo/i), { target: { value: 'Víspera de Navidad' } });
    fireEvent.click(screen.getByRole('button', { name: /Agregar excepción/i }));

    expect(screen.getByText('2026-12-24')).toBeInTheDocument();
    expect(screen.getByText('Víspera de Navidad')).toBeInTheDocument();
    expect(screen.getByText('Cerrado')).toBeInTheDocument();
  });

  it('permite un horario propio por canal para el equipo', () => {
    renderForm();
    openTab(/3\. Traspaso a una persona/i);

    const whatsapp = screen.getByRole('switch', { name: /Horario propio para WhatsApp/i });
    expect(whatsapp).not.toBeChecked();
    fireEvent.click(whatsapp);
    expect(whatsapp).toBeChecked();
    expect(screen.getAllByLabelText(/Hora de entrada del equipo el lunes/i).length).toBeGreaterThan(1);
  });

  it('configura el horario del equipo humano y el mensaje fuera de ese horario', () => {
    renderForm();
    openTab(/3\. Traspaso a una persona/i);

    expect(screen.getByText(/Días y horas del equipo/i)).toBeInTheDocument();
    const saturday = screen.getByRole('checkbox', { name: 'Sábado' });
    expect(saturday).not.toBeChecked();
    fireEvent.click(saturday);
    expect(screen.getByLabelText(/Hora de entrada del equipo el sábado/i)).toHaveValue('08:00');

    fireEvent.change(screen.getByLabelText(/Mensaje fuera del horario del equipo/i), {
      target: { value: 'Nuestro equipo vuelve el lunes a las 8.' },
    });
    expect(screen.getByLabelText(/Mensaje fuera del horario del equipo/i)).toHaveValue('Nuestro equipo vuelve el lunes a las 8.');
  });

  it('exige horario y mensaje fuera de horario cuando la función está activa', async () => {
    renderForm();
    openTab(/2\. Reglas del negocio/i);

    for (const checkbox of screen.getAllByRole('checkbox') as HTMLInputElement[]) {
      if (checkbox.checked) fireEvent.click(checkbox);
    }
    fireEvent.change(screen.getByLabelText(/Mensaje fuera de horario/i), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: /Guardar cambios/i }));

    expect(await screen.findByText(/Agrega al menos un día de atención/i)).toBeInTheDocument();
    expect(screen.getByText(/Escribe el mensaje para fuera de horario/i)).toBeInTheDocument();
  });
});
