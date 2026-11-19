import { useState } from 'react';
import { authPath, panelPath } from '@/shared/navigation';
import { apiClient, getAccessToken } from '@/shared/api';
import { notifyDevSessionChanged } from '@/shared/config/devPanel';
import { can, type PermissionAction } from '@/shared/permissions';
import { getMockAuthUser, MOCK_SIGNUP_CODE, resetTenantMock, setMockAuthUser } from '../authHandlers';
import { MOCK_ROLES, updateDevState, type DevState, type MockRole } from '../devState';
import { Badge, PanelButton, Section, Toggle } from './controls';

const ROLE_LABELS: Record<MockRole, string> = {
  owner: 'Propietario',
  admin: 'Administración',
  agent: 'Agente',
  viewer: 'Solo lectura',
};

/** Exhaustivo a propósito: si el contrato suma un permiso, el compilador obliga a nombrarlo aquí. */
const ACTION_LABELS: Record<PermissionAction, string> = {
  'orders:read': 'Ver pedidos',
  'orders:write': 'Gestionar pedidos',
  'orders:invoice': 'Emitir facturas',
  'payments:refund': 'Reembolsar e investigar incidentes de pago',
  'payments:resolve': 'Confirmar o descartar reembolsos',
  'conversations:read': 'Ver conversaciones',
  'conversations:write': 'Responder conversaciones',
  'contacts:read': 'Ver contactos',
  'contacts:write': 'Editar contactos',
  'bot:read': 'Ver el bot',
  'bot:write': 'Configurar el bot',
  'channels:read': 'Ver canales',
  'channels:write': 'Configurar canales',
  'team:read': 'Ver el equipo',
  'team:manage': 'Gestionar el equipo',
  'billing:read': 'Ver el plan',
  'billing:manage': 'Gestionar el plan',
  'data:manage': 'Importar y exportar datos',
};

const ACTIONS = Object.keys(ACTION_LABELS).filter((key): key is PermissionAction => key in ACTION_LABELS);

const ROLE_CHOICES: readonly (MockRole | null)[] = [null, ...MOCK_ROLES];

const setTestRole = (roleOverride: MockRole | null): void => {
  updateDevState({ roleOverride });
  notifyDevSessionChanged();
};

const closeMockSession = async (): Promise<void> => {
  setMockAuthUser(null);
  resetTenantMock();
  try {
    await apiClient.POST('/auth/logout');
  } catch {
    // La navegación completa limpia igualmente el token en memoria y la sesión simulada.
  }
  window.location.replace(authPath.login());
};

const RoleSection = ({ state }: { state: DevState }) => {
  const selected = state.roleOverride;
  // Sin rol de prueba se muestra lo que puede el propietario, que es el rol real de la persona de prueba.
  const previewRole: MockRole = selected ?? 'owner';

  return (
    <Section
      title="Probar como"
      description="El servidor simulado entrega este rol en el negocio activo; la app lo relee sin recargar."
      action={<Badge tone={selected ? 'warning' : 'neutral'}>{selected ? ROLE_LABELS[selected] : 'rol real'}</Badge>}
    >
      <div role="group" aria-label="Rol de prueba" className="flex flex-wrap gap-1.5">
        {ROLE_CHOICES.map((role) => (
          <button
            key={role ?? 'real'}
            type="button"
            aria-pressed={selected === role}
            onClick={() => setTestRole(role)}
            className={`rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] ${
              selected === role
                ? 'border-[var(--color-primary)] bg-[var(--color-primary-light)] text-[var(--color-primary)]'
                : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)]'
            }`}
          >
            {role ? ROLE_LABELS[role] : 'Rol real'}
          </button>
        ))}
      </div>
      <ul aria-label={`Permisos de ${ROLE_LABELS[previewRole]}`} className="grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2">
        {ACTIONS.map((action) => {
          const allowed = can(previewRole, action);
          return (
            <li key={action} className="flex items-center justify-between gap-2 text-xs">
              <span className={allowed ? 'text-[var(--color-text)]' : 'text-[var(--color-text-subtle)]'}>{ACTION_LABELS[action]}</span>
              <Badge tone={allowed ? 'success' : 'neutral'}>{allowed ? 'sí' : 'no'}</Badge>
            </li>
          );
        })}
      </ul>
      <p className="text-[11px] leading-snug text-[var(--color-text-subtle)]">
        Solo sirve para probar la interfaz: el acceso real lo decide el servidor, que también responde 403 a lo no permitido
        (usa «Sin permiso» en Red para ver ese estado).
      </p>
    </Section>
  );
};

export const SessionTab = ({ state }: { state: DevState }) => {
  const [, refresh] = useState(0);
  const user = getMockAuthUser();
  const hasToken = getAccessToken() !== null;

  return (
    <div className="space-y-4">
      <Section
        title="Sesión simulada"
        description="Vive solo en memoria dentro de esta pestaña; recargar la página vuelve al acceso."
        action={<Badge tone={user ? 'success' : 'neutral'}>{user ? 'activa' : 'sin sesión'}</Badge>}
      >
        {user ? (
          <dl className="space-y-1.5 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface-subtle)] px-2.5 py-2 text-xs">
            <div className="flex justify-between gap-3">
              <dt className="text-[var(--color-text-subtle)]">Persona</dt>
              <dd className="truncate font-semibold text-[var(--color-text)]">{user.fullName}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[var(--color-text-subtle)]">Correo</dt>
              <dd className="truncate text-[var(--color-text)]">{user.email}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[var(--color-text-subtle)]">Negocio</dt>
              <dd className="truncate text-[var(--color-text)]">{user.companyName}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[var(--color-text-subtle)]">Tenant / rol</dt>
              <dd className="truncate font-mono text-[11px] text-[var(--color-text)]">
                {user.tenantId} · {state.roleOverride ?? user.role}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[var(--color-text-subtle)]">Token en memoria</dt>
              <dd className="font-semibold text-[var(--color-text)]">{hasToken ? 'presente' : 'ausente'}</dd>
            </div>
          </dl>
        ) : (
          <p className="rounded-lg border border-dashed border-[var(--color-border)] px-3 py-2 text-xs text-[var(--color-text-subtle)]">
            No hay una persona autenticada en el mock. Entra por la pantalla de acceso o usa «Ir al acceso».
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <PanelButton onClick={() => refresh((value) => value + 1)}>Actualizar</PanelButton>
          <PanelButton onClick={() => window.location.assign(panelPath.dashboard())}>Ir al panel</PanelButton>
          <PanelButton onClick={() => window.location.assign(authPath.login())}>Ir al acceso</PanelButton>
          {user ? (
            <PanelButton variant="danger" onClick={() => void closeMockSession()}>
              Cerrar sesión mock
            </PanelButton>
          ) : null}
        </div>
      </Section>

      <RoleSection state={state} />

      <Section title="Negocios" description="Prueba el selector de negocio y el aislamiento entre ellos.">
        <Toggle
          label="Persona con dos negocios (selector)"
          description="Activa el segundo negocio de prueba (Calzado Bogotá, con rol de administración)."
          checked={state.multiBusiness}
          onChange={(value) => updateDevState({ multiBusiness: value })}
        />
      </Section>

      <Section title="Credenciales de prueba" description="Solo existen en el mock; no son usuarios reales.">
        <ul className="space-y-1 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface-subtle)] px-3 py-2 text-xs text-[var(--color-text-muted)]">
          <li>Cualquier correo con formato válido inicia sesión.</li>
          <li>Cualquier contraseña no vacía es aceptada.</li>
          <li>
            El código de verificación es <strong className="font-mono text-[var(--color-text)]">{MOCK_SIGNUP_CODE}</strong>.
          </li>
        </ul>
      </Section>
    </div>
  );
};
