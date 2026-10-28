import React from 'react';
import { Badge } from '@/shared/ui';
import { ShieldCheck, ShieldAlert, CheckCircle, Ban } from 'lucide-react';

interface ConsentStatusProps {
  isOptedOut?: boolean;
  consentDate?: Date | string;
}

export const ConsentStatus: React.FC<ConsentStatusProps> = ({
  isOptedOut = false,
  consentDate,
}) => {
  return (
    <div className="bg-[var(--color-surface-subtle)] p-3 rounded-2xl border border-[var(--color-border)] space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-[var(--color-text)] flex items-center gap-1.5">
          {isOptedOut ? (
            <ShieldAlert size={14} className="text-[var(--color-warning-text)]" />
          ) : (
            <ShieldCheck size={14} className="text-emerald-600" />
          )}
          <span>Autorización Tratamiento de Datos</span>
        </span>

        {isOptedOut ? (
          <Badge variant="danger" className="flex items-center gap-1 text-xs">
            <Ban size={12} />
            <span>Opt-out (STOP)</span>
          </Badge>
        ) : (
          <Badge variant="success" className="flex items-center gap-1 text-xs">
            <CheckCircle size={12} />
            <span>Autorizado (Habeas Data)</span>
          </Badge>
        )}
      </div>

      <p className="text-xs text-[var(--color-text-muted)]">
        {isOptedOut ? (
          <span className="text-amber-700 font-medium">
            El cliente envió palabra clave de cancelación (STOP). No enviar comunicaciones comerciales automáticas.
          </span>
        ) : (
          <span>
            Autorización otorgada de conformidad con la Ley 1581 de 2012.
            {consentDate ? ` Registrada el ${new Date(consentDate).toLocaleDateString('es-CO')}.` : ''}
          </span>
        )}
      </p>
    </div>
  );
};
