import React from 'react';
import { Mail, RefreshCw, Trash2, Clock, AlertCircle } from 'lucide-react';
import { Button, Card, Badge } from '@/shared/ui';
import type { TeamInvitationViewModel } from '../api/mappers';

interface InvitationListProps {
  invitations: TeamInvitationViewModel[];
  onResend: (id: string) => void;
  onRevoke: (id: string) => void;
}

export const InvitationList: React.FC<InvitationListProps> = ({ invitations, onResend, onRevoke }) => {
  if (!invitations || invitations.length === 0) {
    return (
      <Card className="p-6 text-center bg-[var(--color-surface-subtle)]/50 border-dashed border-[var(--color-border)]">
        <p className="text-sm text-[var(--color-text-muted)]">No hay invitaciones pendientes en este momento.</p>
      </Card>
    );
  }

  const roleLabels: Record<string, string> = {
    owner: 'Propietario',
    admin: 'Administrador',
    agent: 'Agente / Ventas',
    viewer: 'Solo Lectura',
  };

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-bold text-[var(--color-text)] uppercase tracking-wider">
        Invitaciones Pendientes ({invitations.length})
      </h3>

      <div className="grid grid-cols-1 gap-3">
        {invitations.map((inv) => {
          const isExpired = new Date() > inv.expiresAt;

          return (
            <Card key={inv.id} className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-amber-100 bg-[var(--color-warning-bg)]/20">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-amber-100 text-[var(--color-warning-text)] flex items-center justify-center flex-shrink-0">
                  <Mail size={18} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-[var(--color-text)] text-sm truncate">{inv.email}</span>
                    <Badge variant="neutral" className="text-[10px]">
                      {roleLabels[inv.role] || inv.role}
                    </Badge>
                    {isExpired && (
                      <span className="inline-flex items-center gap-1 text-[10px] text-[var(--color-danger)] bg-[var(--color-danger-bg)] px-2 py-0.5 rounded-full border border-red-100 font-medium">
                        <AlertCircle size={10} /> Expirada
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--color-text-muted)] mt-0.5 flex items-center gap-1">
                    <Clock size={11} /> Invitado por {inv.invitedBy} · Expira el {inv.expiresAt.toLocaleDateString()}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto justify-end pt-2 sm:pt-0 border-t sm:border-t-0 border-[var(--color-border)]">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onResend(inv.id)}
                  className="text-xs h-8"
                >
                  <RefreshCw size={13} className="mr-1.5" /> Reenviar
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onRevoke(inv.id)}
                  className="text-xs h-8 text-[var(--color-danger)] hover:bg-[var(--color-danger-bg)] hover:text-red-700"
                >
                  <Trash2 size={13} className="mr-1.5" /> Revocar
                </Button>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
};
