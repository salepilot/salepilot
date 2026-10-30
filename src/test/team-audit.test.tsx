/// <reference types="@testing-library/jest-dom" />
// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { RevokeInvitationDialog } from '@/features/team/components/RevokeInvitationDialog';
import { InviteMemberDialog } from '@/features/team/components/InviteMemberDialog';
import { AgentAvailabilityToggle } from '@/features/team/components/AgentAvailabilityToggle';
import type { TeamInvitationViewModel } from '@/features/team/api/mappers';

const invitation: TeamInvitationViewModel = {
  id: 'inv_1',
  email: 'invitado@ejemplo.co',
  role: 'agent',
  invitedBy: 'Carlos Mendoza',
  invitedAt: new Date('2026-10-20'),
  expiresAt: new Date('2026-10-27'),
  status: 'pending',
};

describe('Auditoría de Equipo (OC2)', () => {
  afterEach(() => cleanup());

  it('revocar una invitación pide confirmación antes de ejecutar', () => {
    const onConfirm = vi.fn();
    render(
      <RevokeInvitationDialog isOpen invitation={invitation} onClose={vi.fn()} onConfirm={onConfirm} />,
    );

    expect(screen.getByText(/invitado@ejemplo\.co/)).toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Sí, revocar invitación/i }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('muestra dentro del diálogo el error del servidor al invitar', () => {
    render(
      <InviteMemberDialog
        isOpen
        onClose={vi.fn()}
        onInvite={vi.fn()}
        errorMessage="Ese correo ya tiene una invitación pendiente o pertenece al equipo."
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(/ya tiene una invitación pendiente/i);
  });

  it('bloquea la disponibilidad y avisa mientras guarda', () => {
    render(
      <AgentAvailabilityToggle memberName="Mateo Giraldo" currentAvailability="available" isUpdating onToggle={vi.fn()} />,
    );

    expect(screen.getByRole('switch')).toBeDisabled();
    expect(screen.getByText('Guardando...')).toBeInTheDocument();
  });
});
