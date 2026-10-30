/// <reference types="@testing-library/jest-dom" />
// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppProviders } from '@/app/providers';
import { SignupDetailsStep } from '@/features/auth/components/SignupDetailsStep';
import { OnboardingPage } from '@/features/onboarding/pages/OnboardingPage';
import { setMockAuthUser } from '@/mocks/authHandlers';
import { resetDevState, updateDevState } from '@/mocks/devState';

describe('Auditoría de registro y onboarding (OC4)', () => {
  afterEach(() => {
    cleanup();
    setMockAuthUser(null);
    resetDevState();
  });

  it('muestra el correo verificado y permite cambiarlo antes de crear la cuenta', () => {
    const onChangeEmail = vi.fn();
    render(
      <MemoryRouter>
        <SignupDetailsStep
          email="nueva@empresa.co"
          isSubmitting={false}
          onSubmit={vi.fn()}
          onChangeEmail={onChangeEmail}
        />
      </MemoryRouter>,
    );

    expect(screen.getByText('nueva@empresa.co')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /cambiar correo/i }));
    expect(onChangeEmail).toHaveBeenCalledTimes(1);
  });

  it('no muestra la guía de activación a un rol sin permiso', async () => {
    updateDevState({ roleOverride: 'agent' });
    setMockAuthUser({
      id: 'usr_agent',
      email: 'agente@ejemplo.co',
      fullName: 'Agente de prueba',
      role: 'agent',
      tenantId: 'tenant_1',
      companyName: 'La Juguetería',
    });

    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/onboarding']}>
          <OnboardingPage />
        </MemoryRouter>
      </AppProviders>,
    );

    expect(await screen.findByRole('heading', { name: /no tienes acceso a la guía/i })).toBeInTheDocument();
    expect(screen.queryByText(/guía de activación inicial/i)).not.toBeInTheDocument();
  });

  it('deja seguir la guía a una persona propietaria', async () => {
    setMockAuthUser({
      id: 'usr_owner',
      email: 'duena@ejemplo.co',
      fullName: 'Dueña de prueba',
      role: 'owner',
      tenantId: 'tenant_1',
      companyName: 'La Juguetería',
    });

    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/onboarding']}>
          <OnboardingPage />
        </MemoryRouter>
      </AppProviders>,
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /vamos a activar tu negocio/i })).toBeInTheDocument();
    });
  });
});
