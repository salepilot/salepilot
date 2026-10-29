import { useState } from 'react';
import { authPath, panelPath } from '@/shared/navigation';
import { apiClient, getAccessToken } from '@/shared/api';
import { getMockAuthUser, MOCK_SIGNUP_CODE, resetTenantMock, setMockAuthUser } from '../authHandlers';
import { Badge, PanelButton, Section } from './controls';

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

export const SessionTab = () => {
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
                {user.tenantId} · {user.role}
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

      <Section title="Credenciales de prueba" description="Solo existen en el mock; no son usuarios reales.">
        <ul className="space-y-1 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface-subtle)] px-3 py-2 text-xs text-[var(--color-text-muted)]">
          <li>Cualquier correo con formato válido inicia sesión.</li>
          <li>Cualquier contraseña no vacía es aceptada.</li>
          <li>
            El código de verificación es <strong className="font-mono text-[var(--color-text)]">{MOCK_SIGNUP_CODE}</strong>.
          </li>
        </ul>
      </Section>

      <Section title="Qué tener en cuenta" description="El panel no cambia permisos ni acceso: solo muestra y facilita la prueba.">
        <p className="text-xs leading-relaxed text-[var(--color-text-muted)]">
          Los permisos siguen decidiéndose por el rol que devuelve el servidor. Usa el interruptor «Persona con dos
          negocios» en Escenarios para revisar el selector, y «Sin permiso (403 global)» en Red para los estados de
          acceso denegado.
        </p>
      </Section>
    </div>
  );
};
