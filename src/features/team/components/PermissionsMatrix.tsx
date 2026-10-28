import React from 'react';
import { Check, X } from 'lucide-react';
import { Card } from '@/shared/ui';

export const PermissionsMatrix: React.FC = () => {
  const permissions = [
    { module: 'Gestión de Miembros y Roles', owner: true, admin: true, agent: false, viewer: false },
    { module: 'Configuración de Facturación y Plan', owner: true, admin: false, agent: false, viewer: false },
    { module: 'Conexión de Canales y Webhooks', owner: true, admin: true, agent: false, viewer: false },
    { module: 'Configuración del Bot y Guardrails', owner: true, admin: true, agent: false, viewer: false },
    { module: 'Atención de Chats y Handoff', owner: true, admin: true, agent: true, viewer: false },
    { module: 'Gestión de Pedidos y Catálogo', owner: true, admin: true, agent: true, viewer: false },
    { module: 'Visualización de Dashboards y Reportes', owner: true, admin: true, agent: true, viewer: true },
  ];

  return (
    <Card className="p-6 space-y-4">
      <div>
        <h3 className="text-base font-bold text-[var(--color-text)]">Matriz de Permisos por Rol</h3>
        <p className="text-xs text-[var(--color-text-muted)]">
          Coherente con los permisos de acceso del sistema (Sesión 7)
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[var(--color-text-muted)] uppercase">
              <th className="py-3 px-3">Funcionalidad / Módulo</th>
              <th className="py-3 px-3 text-center">Propietario (Owner)</th>
              <th className="py-3 px-3 text-center">Administrador</th>
              <th className="py-3 px-3 text-center">Agente / Ventas</th>
              <th className="py-3 px-3 text-center">Solo Lectura (Viewer)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {permissions.map((p, idx) => (
              <tr key={idx} className="hover:bg-[var(--color-surface-subtle)]/50">
                <td className="py-3 px-3 font-medium text-[var(--color-text)]">{p.module}</td>
                <td className="py-3 px-3 text-center">
                  {p.owner ? <Check size={16} className="mx-auto text-emerald-600" /> : <X size={16} className="mx-auto text-[var(--color-text-subtle)]" />}
                </td>
                <td className="py-3 px-3 text-center">
                  {p.admin ? <Check size={16} className="mx-auto text-emerald-600" /> : <X size={16} className="mx-auto text-[var(--color-text-subtle)]" />}
                </td>
                <td className="py-3 px-3 text-center">
                  {p.agent ? <Check size={16} className="mx-auto text-emerald-600" /> : <X size={16} className="mx-auto text-[var(--color-text-subtle)]" />}
                </td>
                <td className="py-3 px-3 text-center">
                  {p.viewer ? <Check size={16} className="mx-auto text-emerald-600" /> : <X size={16} className="mx-auto text-[var(--color-text-subtle)]" />}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
};
