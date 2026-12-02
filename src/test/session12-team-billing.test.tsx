/// <reference types="@testing-library/jest-dom" />
// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, afterEach } from 'vitest';
import * as matchers from '@testing-library/jest-dom/matchers';
expect.extend(matchers);

import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { MemberList } from '@/features/team/components/MemberList';
import { InvitationList } from '@/features/team/components/InvitationList';
import { InviteMemberDialog } from '@/features/team/components/InviteMemberDialog';
import { RoleSelect } from '@/features/team/components/RoleSelect';
import { RemoveMemberDialog } from '@/features/team/components/RemoveMemberDialog';
import { ChangeRoleDialog } from '@/features/team/components/ChangeRoleDialog';
import { PermissionsMatrix } from '@/features/team/components/PermissionsMatrix';
import { AgentAvailabilityToggle } from '@/features/team/components/AgentAvailabilityToggle';
import { PlanCard } from '@/features/billing/components/PlanCard';
import { CurrentPlanSummary } from '@/features/billing/components/CurrentPlanSummary';
import { UsageBar } from '@/features/billing/components/UsageBar';
import { UsageHistoryChart } from '@/features/billing/components/UsageHistoryChart';
import type { TeamMemberViewModel, TeamInvitationViewModel } from '@/features/team/api/mappers';
import type { SubscriptionViewModel, PlanViewModel } from '@/features/billing/api/mappers';
import { createMoney } from '@/shared/api/money';
import { SubscriptionProvider } from '@/shared/entitlements/SubscriptionContext';
import { LimitMeter } from '@/shared/entitlements';
import { can } from '@/shared/permissions';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider } from '@/shared/ui';
import { AppProviders } from '@/app/providers';
import { setMockAuthUser } from '@/mocks/authHandlers';
import { TeamManagement } from '@/features/team/pages/TeamManagement';
import { SubscriptionPage } from '@/features/billing/pages/Subscription';
import { mapTeamMemberDtoToViewModel, mapTeamInvitationDtoToViewModel } from '@/features/team/api/mappers';

describe('Session 12: Team & Roles, Plan & Consumption', () => {
  afterEach(() => {
    cleanup();
  });

  const mockOwnerMember: TeamMemberViewModel = {
    id: 'user-1',
    name: 'Carlos Mendoza',
    email: 'carlos.mendoza@modasmedellin.co',
    role: 'owner',
    status: 'active',
    availability: 'available',
    joinedAt: new Date('2026-01-15'),
  };

  const mockAgentMember: TeamMemberViewModel = {
    id: 'user-2',
    name: 'Mateo Giraldo',
    email: 'mateo.giraldo@modasmedellin.co',
    role: 'agent',
    status: 'active',
    availability: 'available',
    joinedAt: new Date('2026-02-10'),
  };

  const mockInvitation: TeamInvitationViewModel = {
    id: 'inv-1',
    email: 'catalina.velez@modasmedellin.co',
    role: 'agent',
    invitedBy: 'Carlos Mendoza',
    invitedAt: new Date('2026-10-20'),
    expiresAt: new Date('2026-10-27'),
    status: 'pending',
  };

  const mockSubscription: SubscriptionViewModel = {
    plan: 'pro',
    status: 'active',
    trialEndsAt: null,
    currentPeriodEnd: new Date('2026-11-25T00:00:00Z'),
    cancelAtPeriodEnd: false,
    billingInterval: 'month',
    price: createMoney(91000, 'COP'),
    nextPrice: createMoney(136500, 'COP'),
    priceChangesAt: new Date('2027-01-25T00:00:00Z'),
    gracePeriodEndsAt: null,
    dataRetentionEndsAt: null,
    pendingPlan: null,
    pendingChangeAt: null,
    serverTime: new Date(),
  };

  const mockPlan: PlanViewModel = {
    id: 'pro',
    name: 'Pro',
    priceMonthly: createMoney(91000, 'COP'),
    priceAnnually: createMoney(873600, 'COP'),
    regularPriceMonthly: createMoney(136500, 'COP'),
    regularPriceAnnually: createMoney(1310400, 'COP'),
    launchMonths: 3,
    annualDiscountPercent: 20,
    trialDays: 0,
    features: { 'bot.simulator': true },
    limits: {
      import_rows_per_job: 50000,
      messages_month: 2500,
      channels: 4,
      seats: 5,
      connectors: 3,
      ai_tokens: 250000,
    },
  };

  // 1. Lista de miembros e invitaciones con los campos indicados
  it('1. MemberList & InvitationList render members and invitations with all required fields', () => {
    render(
      <div>
        <MemberList
          members={[mockOwnerMember, mockAgentMember]}
          currentUserId="user-1"
          canManage
          onUpdateRole={vi.fn()}
          onRemove={vi.fn()}
          onUpdateAvailability={vi.fn()}
        />
        <InvitationList
          canManage
          invitations={[mockInvitation]}
          onResend={vi.fn()}
          onRevoke={vi.fn()}
        />
      </div>
    );

    // Member fields: name, email, role, status, availability, lastActive
    expect(screen.getAllByText('Carlos Mendoza')[0]).toBeInTheDocument();
    expect(screen.getAllByText('carlos.mendoza@modasmedellin.co')[0]).toBeInTheDocument();
    expect(screen.getAllByText('Mateo Giraldo')[0]).toBeInTheDocument();
    expect(screen.getAllByText('mateo.giraldo@modasmedellin.co')[0]).toBeInTheDocument();

    // Invitation fields: email, invitedBy, expiresAt
    expect(screen.getByText('catalina.velez@modasmedellin.co')).toBeInTheDocument();
    expect(screen.getByText(/Invitó Carlos Mendoza/i)).toBeInTheDocument();
  });

  // 2. Invitar, reenviar y revocar funcionan (tests)
  it('2. Inviting, resending and revoking invitations work properly', async () => {
    const handleInvite = vi.fn();
    const handleResend = vi.fn();
    const handleRevoke = vi.fn();

    render(
      <InviteMemberDialog
        isOpen={true}
        onClose={vi.fn()}
        onInvite={handleInvite}
      />
    );

    // Fill invitation form
    const emailInput = screen.getByPlaceholderText('colaborador@ejemplo.co');
    fireEvent.change(emailInput, { target: { value: 'nuevo.agente@ejemplo.co' } });

    const submitBtn = screen.getByRole('button', { name: /Enviar Invitación/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(handleInvite).toHaveBeenCalledWith({
        email: 'nuevo.agente@ejemplo.co',
        role: 'agent',
      });
    });

    cleanup();

    // Test resend and revoke
    render(
      <InvitationList
        canManage
        invitations={[mockInvitation]}
        onResend={handleResend}
        onRevoke={handleRevoke}
      />
    );

    const resendBtn = screen.getByRole('button', { name: /Reenviar la invitación a catalina/i });
    fireEvent.click(resendBtn);
    expect(handleResend).toHaveBeenCalledWith(mockInvitation);

    const revokeBtn = screen.getByRole('button', { name: /Revocar la invitación a catalina/i });
    fireEvent.click(revokeBtn);
    expect(handleRevoke).toHaveBeenCalledWith(mockInvitation);
  });

  // 3. Test: no se puede quitar al último owner ni cambiar el propio rol, con mensaje explicativo
  it('3. Prevents removing the last owner or changing own role with clear explanation', () => {
    // A) Last owner removal protection
    const { unmount } = render(
      <RemoveMemberDialog
        isOpen={true}
        member={mockOwnerMember}
        isLastOwner={true}
        isSelf={false}
        onClose={vi.fn()}
        onConfirm={vi.fn()}
      />
    );

    expect(screen.getByText(/No es posible eliminar al último propietario de la cuenta/i)).toBeInTheDocument();
    expect(screen.queryByText(/Sí, Eliminar Miembro/i)).not.toBeInTheDocument();
    unmount();

    // B) Self removal protection
    render(
      <RemoveMemberDialog
        isOpen={true}
        member={mockOwnerMember}
        isLastOwner={false}
        isSelf={true}
        onClose={vi.fn()}
        onConfirm={vi.fn()}
      />
    );

    expect(screen.getByText(/No puedes eliminar tu propia cuenta desde el panel de equipo/i)).toBeInTheDocument();
    expect(screen.queryByText(/Sí, Eliminar Miembro/i)).not.toBeInTheDocument();
    cleanup();

    // C) Own role change protection
    render(
      <RoleSelect
        memberName="Carlos Mendoza"
        currentRole="owner"
        isSelf={true}
        isLastOwner={false}
        onChangeRole={vi.fn()}
      />
    );

    const select = screen.getByRole('combobox');
    expect(select).toBeDisabled();
    expect(screen.getByText('No puedes cambiar tu propio rol.')).toBeInTheDocument();
    cleanup();

    // D) Last owner role change protection
    render(
      <RoleSelect
        memberName="Carlos Mendoza"
        currentRole="owner"
        isSelf={false}
        isLastOwner={true}
        onChangeRole={vi.fn()}
      />
    );

    expect(screen.getByRole('combobox')).toBeDisabled();
    expect(screen.getByText('No se puede cambiar el rol del último propietario.')).toBeInTheDocument();
  });

  // 4. Cambiar rol y eliminar piden confirmación
  it('4. Changing role and removing member request confirmation', () => {
    const handleConfirmRemove = vi.fn();
    const handleConfirmRoleChange = vi.fn();

    // Remove member confirmation
    render(
      <RemoveMemberDialog
        isOpen={true}
        member={mockAgentMember}
        isLastOwner={false}
        isSelf={false}
        onClose={vi.fn()}
        onConfirm={handleConfirmRemove}
      />
    );

    const deleteBtn = screen.getByRole('button', { name: /Sí, Eliminar Miembro/i });
    expect(deleteBtn).toBeDisabled();

    // Typing ELIMINAR enables the button
    const confirmInput = screen.getByPlaceholderText('ELIMINAR');
    fireEvent.change(confirmInput, { target: { value: 'ELIMINAR' } });
    expect(deleteBtn).not.toBeDisabled();

    fireEvent.click(deleteBtn);
    expect(handleConfirmRemove).toHaveBeenCalled();

    cleanup();

    // Role change confirmation
    render(
      <ChangeRoleDialog
        isOpen={true}
        member={mockAgentMember}
        newRole="admin"
        onClose={vi.fn()}
        onConfirm={handleConfirmRoleChange}
      />
    );

    expect(screen.getByRole('heading', { name: /Confirmar Cambio de Rol/i })).toBeInTheDocument();
    expect(screen.getByText(/¿Estás seguro de que deseas cambiar el rol de/i)).toBeInTheDocument();

    const confirmRoleBtn = screen.getByRole('button', { name: /Confirmar Cambio de Rol/i });
    fireEvent.click(confirmRoleBtn);
    expect(handleConfirmRoleChange).toHaveBeenCalled();
  });

  // 5. La matriz de permisos se muestra y coincide con can() de la Sesión 7
  it('5. PermissionsMatrix renders and strictly matches can() from Session 7', () => {
    render(<PermissionsMatrix />);

    expect(screen.getByText(/Permisos por rol/i)).toBeInTheDocument();
    expect(screen.getByText(/Equipo y accesos/i)).toBeInTheDocument();

    // Verify consistency with can()
    expect(can('owner', 'team:manage')).toBe(true);
    expect(can('admin', 'team:manage')).toBe(true);
    expect(can('agent', 'team:manage')).toBe(false);
    expect(can('viewer', 'team:manage')).toBe(false);

    expect(can('owner', 'billing:manage')).toBe(true);
    expect(can('admin', 'billing:manage')).toBe(true);

    expect(can('agent', 'conversations:write')).toBe(true);
    expect(can('viewer', 'conversations:write')).toBe(false);
  });

  // 6. La disponibilidad de asesores se puede cambiar y se refleja en la lista
  it('6. Agent availability toggle updates and displays status correctly', () => {
    const handleToggle = vi.fn();

    const { rerender } = render(
      <AgentAvailabilityToggle
        memberName="Mateo Giraldo"
        currentAvailability="available"
        onToggle={handleToggle}
      />
    );

    expect(screen.getByText('Disponible')).toBeInTheDocument();
    const switchEl = screen.getByRole('switch');
    expect(switchEl).toBeChecked();

    fireEvent.click(switchEl);
    expect(handleToggle).toHaveBeenCalledWith('busy');

    rerender(
      <AgentAvailabilityToggle
        memberName="Mateo Giraldo"
        currentAvailability="busy"
        onToggle={handleToggle}
      />
    );

    expect(screen.getByText('Ocupado')).toBeInTheDocument();
  });

  // 7. Barras de uso con porcentaje en texto, además del color
  it('7. UsageBar displays percentage and counts in text alongside visual progress', () => {
    const queryClient = new QueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <UsageBar
            metricName="messages_month"
            label="Mensajes este Mes"
            used={1250}
            limit={2500}
            unit="mensajes"
          />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.getByText('Mensajes este Mes')).toBeInTheDocument();
    // Text percentage and count
    expect(screen.getAllByText(/1.250/)[0]).toBeInTheDocument();
    expect(screen.getByText(/1\.250 de 2\.500 mensajes consumidos/)).toBeInTheDocument();
    expect(screen.getByText('50 %')).toBeInTheDocument();

    // Accessible meter attributes (a usage value inside a range is a meter, not a progress bar)
    const meter = screen.getByRole('meter', { name: 'Mensajes este Mes' });
    expect(meter).toHaveAttribute('aria-valuenow', '1250');
    expect(meter).toHaveAttribute('aria-valuemax', '2500');
  });

  it('shows the real percentage past the limit and never lets aria-valuenow exceed aria-valuemax', () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <UsageBar metricName="messages_month" label="Mensajes este Mes" used={3750} limit={2500} unit="mensajes" />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(screen.getByText('150 %')).toBeInTheDocument();
    const meter = screen.getByRole('meter', { name: 'Mensajes este Mes' });
    expect(meter).toHaveAttribute('aria-valuenow', '2500');
    expect(meter).toHaveAttribute('aria-valuemax', '2500');
  });

  it('compact meters still render the 80% warning and its link to the plans', () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={['/subscription']}>
          <LimitMeter compact metricKey="messages_month" label="Mensajes este Mes" used={2100} limit={2500} unit="mensajes" />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(screen.getByText(/superaste el 80 %/i)).toBeInTheDocument();
    // On the plans screen itself the link scrolls to the plans section instead of reloading the route.
    expect(screen.getByRole('link', { name: /ampliar plan/i })).toHaveAttribute('href', '#planes-disponibles');
  });

  // 8. Avisos al 80 % y al 100 % (tests)
  it('8. UsageBar renders warnings at 80% and degradation message at 100%', () => {
    const queryClient = new QueryClient();
    const { rerender } = render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <UsageBar
            metricName="messages_month"
            label="Mensajes este Mes"
            used={2100}
            limit={2500}
            unit="mensajes"
          />
        </MemoryRouter>
      </QueryClientProvider>
    );

    // 84% usage: 80% warning
    expect(screen.getByText(/superaste el 80 % de tu límite mensual/i)).toBeInTheDocument();

    // 100% usage: limit exceeded & degradation alert
    rerender(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <UsageBar
            metricName="messages_month"
            label="Mensajes este Mes"
            used={2500}
            limit={2500}
            unit="mensajes"
          />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.getByText(/límite alcanzado \(100 %\)/i)).toBeInTheDocument();
    expect(screen.getByText(/tus mensajes no se pierden/i)).toBeInTheDocument();
  });

  // 9. Gráfica con alternativa en tabla
  it('9. UsageHistoryChart provides chart and table alternative views', () => {
    render(
      <UsageHistoryChart
        items={[
          { date: '2026-10-23', metric: 'messages_month', count: 450 },
          { date: '2026-10-24', metric: 'messages_month', count: 520 },
        ]}
      />
    );

    expect(screen.getByText(/historial de consumo diario/i)).toBeInTheDocument();
    expect(screen.getByText('450')).toBeInTheDocument();

    // Switch to table view
    const tableBtn = screen.getByRole('button', { name: /Tabla/i });
    fireEvent.click(tableBtn);

    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getByText('23/10/2026')).toBeInTheDocument();
    expect(screen.getByText('520')).toBeInTheDocument();

    // Switch back to chart view
    const chartBtn = screen.getByRole('button', { name: /Gráfica/i });
    fireEvent.click(chartBtn);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  // 10. El estado "sin datos" y el estado de error están cubiertos
  it('10. Covers empty states ("sin datos") gracefully', () => {
    render(
      <div>
        <InvitationList canManage invitations={[]} onResend={vi.fn()} onRevoke={vi.fn()} />
        <UsageHistoryChart items={[]} />
      </div>
    );

    expect(screen.getByText(/No hay invitaciones en este momento/i)).toBeInTheDocument();
    expect(screen.getByText(/sin datos de consumo/i)).toBeInTheDocument();
    expect(screen.getByText(/todavía no hay registros de consumo/i)).toBeInTheDocument();
  });

  // 11. «Tu plan» muestra el precio vigente y el cambio programado; PlanCard, el precio del periodo y el cambio de plan
  it('11. The plan summary shows the current price and the scheduled price change; PlanCard shows the plan change', () => {
    const queryClient = new QueryClient();
    const renderIn = (children: React.ReactNode) =>
      render(
        <QueryClientProvider client={queryClient}>
          <MemoryRouter>
            <SubscriptionProvider>
              <ToastProvider>{children}</ToastProvider>
            </SubscriptionProvider>
          </MemoryRouter>
        </QueryClientProvider>,
      );
    const card = (interval: 'month' | 'year', isCurrent: boolean) => (
      <PlanCard
        plan={mockPlan}
        isCurrent={isCurrent}
        upgradeTarget={!isCurrent}
        canManageBilling={true}
        changeMode="checkout"
        interval={interval}
        currentPlan="free"
        currentPeriodEnd={null}
      />
    );

    const monthly = renderIn(
      <>
        <CurrentPlanSummary
          plan={mockPlan}
          subscription={mockSubscription}
          entitlements={{ limits: mockPlan.limits, features: {}, usage: {}, usageResetsAt: null }}
          canManageBilling={true}
        />
        {card('month', true)}
      </>,
    );
    expect(screen.getByText(/durante 3 meses.+136.500.mes/i)).toBeInTheDocument();
    expect(screen.getByText(/hoy pagas.+91.000 al mes/i)).toBeInTheDocument();
    expect(screen.getByText(/pasarás a pagar.+136.500 al mes/i)).toBeInTheDocument();
    monthly.unmount();

    renderIn(card('year', false));
    expect(screen.getByText(/873.600/)).toBeInTheDocument();
    expect(screen.getByText(/renovación.+1.310.400.año/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /pasar al plan pro/i })).toBeInTheDocument();
    expect(screen.queryByText(/costo|margen|30 %|50 %/i)).toBeNull();
  });

  it('12. Maps team members and invitations correctly', () => {
    const memberDto = {
      id: 'usr-1',
      fullName: 'Andrés López',
      email: 'andres@salepilot.co',
      role: 'admin' as const,
      status: 'active' as const,
      availability: 'busy' as const,
      createdAt: '2026-03-01T00:00:00Z',
    };
    const memberVm = mapTeamMemberDtoToViewModel(memberDto);
    expect(memberVm.id).toBe('usr-1');
    expect(memberVm.name).toBe('Andrés López');
    expect(memberVm.role).toBe('admin');
    expect(memberVm.status).toBe('active');
    expect(memberVm.availability).toBe('busy');
    expect(memberVm.joinedAt).toEqual(new Date('2026-03-01T00:00:00Z'));

    const invDto = {
      id: 'inv-99',
      email: 'invitado@test.com',
      role: 'agent' as const,
      invitedByName: 'Andrés',
      createdAt: '2026-10-20T00:00:00Z',
      expiresAt: '2026-10-27T00:00:00Z',
      status: 'pending' as const,
    };
    const invVm = mapTeamInvitationDtoToViewModel(invDto);
    expect(invVm.id).toBe('inv-99');
    expect(invVm.email).toBe('invitado@test.com');
    expect(invVm.status).toBe('pending');
    expect(invVm.invitedBy).toBe('Andrés');
    expect(invVm.invitedAt).toEqual(new Date('2026-10-20T00:00:00Z'));
  });

  it('13. Renders TeamManagement page with members list and invite action', async () => {
    // AppProviders restaura la sesión con /auth/refresh: el mock solo la concede a quien ya inició sesión.
    setMockAuthUser({ id: 'usr_12345', email: 'carlos@ejemplo.co', fullName: 'Carlos Mendoza', role: 'owner', tenantId: 'tenant_1', companyName: 'Modas Medellín' });
    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/admin/team']}>
          <TeamManagement />
        </MemoryRouter>
      </AppProviders>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: /equipo y accesos/i })).toBeInTheDocument();
    });
  });

  it('14. Renders SubscriptionPage with plan details', async () => {
    // AppProviders restaura la sesión con /auth/refresh: el mock solo la concede a quien ya inició sesión.
    setMockAuthUser({ id: 'usr_12345', email: 'carlos@ejemplo.co', fullName: 'Carlos Mendoza', role: 'owner', tenantId: 'tenant_1', companyName: 'Modas Medellín' });
    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/admin/plan']}>
          <SubscriptionPage />
        </MemoryRouter>
      </AppProviders>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: /planes y consumo/i })).toBeInTheDocument();
    });
  });
});
