import React, { useState } from 'react';
import { ExternalLink, Copy, Check, AlertOctagon, Globe, Store, ShieldAlert } from 'lucide-react';
import { Card, Badge, Button } from '@/shared/ui';
import type { StoreStatus } from '../api/types';

interface StoreStatusCardProps {
  status: StoreStatus;
  businessName: string;
  subdomain: string;
  customDomain?: string;
  customDomainStatus?: 'pending_dns' | 'verified' | 'failed';
  suspensionReason?: string | null;
  isReadyToPublish: boolean;
  isReadOnly: boolean;
  onOpenPublishDialog: () => void;
  onOpenUnpublishDialog: () => void;
}

export const StoreStatusCard: React.FC<StoreStatusCardProps> = ({
  status,
  businessName,
  subdomain,
  customDomain,
  customDomainStatus,
  suspensionReason,
  isReadyToPublish,
  isReadOnly,
  onOpenPublishDialog,
  onOpenUnpublishDialog,
}) => {
  const [copied, setCopied] = useState(false);

  const port = typeof window !== 'undefined' && window.location.port ? `:${window.location.port}` : '';
  const protocol = typeof window !== 'undefined' ? window.location.protocol : 'http:';

  // If custom domain is verified, prefer it; otherwise use subdomain.localhost
  const effectiveHost =
    customDomain && customDomainStatus === 'verified'
      ? `${customDomain}${port}`
      : `${subdomain || 'mitienda'}.localhost${port}`;

  const publicUrl = `${protocol}//${effectiveHost}`;

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback
    }
  };

  const getStatusBadge = () => {
    switch (status) {
      case 'published':
        return <Badge variant="success">Publicada</Badge>;
      case 'suspended':
        return <Badge variant="danger">Suspendida</Badge>;
      case 'draft':
      default:
        return <Badge variant="warning">En preparación (Borrador)</Badge>;
    }
  };

  return (
    <Card className="p-4 sm:p-6 bg-[var(--color-surface)] border border-[var(--color-border)] shadow-xs rounded-2xl">
      {/* Suspended Alert Banner */}
      {status === 'suspended' && (
        <div
          role="alert"
          className="mb-4 p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 flex items-start gap-3 text-red-900 dark:text-red-200 text-sm"
        >
          <AlertOctagon className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="flex-1">
            <h4 className="font-bold">Tienda suspendida por la plataforma</h4>
            <p className="mt-0.5 text-xs text-red-800 dark:text-red-300">
              {suspensionReason || 'Tu tienda se encuentra temporalmente inactiva por revisión normativa o de pagos.'}
            </p>
            <div className="mt-2">
              <a
                href="mailto:soporte@salepilot.ai"
                className="text-xs font-bold underline hover:no-underline text-red-700 dark:text-red-300"
              >
                Contactar a soporte técnico
              </a>
            </div>
          </div>
        </div>
      )}

      {isReadOnly && (
        <div className="mb-4 p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl flex items-center gap-2.5 text-amber-800 dark:text-amber-200 text-xs font-medium">
          <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
          <span>Modo solo lectura: Tu rol no tiene permisos para publicar o modificar la tienda.</span>
        </div>
      )}

      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        {/* Left: Identity and status */}
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-[var(--color-primary-light)] text-[var(--color-primary)] flex items-center justify-center shrink-0">
            <Store className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-black text-[var(--color-text)] tracking-tight">
                {businessName || 'Mi Tienda Virtual'}
              </h2>
              {getStatusBadge()}
            </div>
            <div className="flex items-center gap-2 mt-1 text-xs text-[var(--color-text-muted)]">
              <Globe className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="font-mono">{publicUrl}</span>
            </div>
          </div>
        </div>

        {/* Right: Actions */}
        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCopyUrl}
            className="flex items-center gap-1.5 text-xs min-h-[38px]"
            aria-label="Copiar enlace de la tienda"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                <span className="text-emerald-700 dark:text-emerald-400 font-bold">¡Copiado!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Copiar URL</span>
              </>
            )}
          </Button>

          <a
            href={publicUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] text-xs font-semibold shadow-2xs transition-colors min-h-[38px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-primary)]"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[var(--color-text-muted)]" aria-hidden="true" />
            <span>Ver mi tienda</span>
          </a>

          {!isReadOnly && status === 'draft' && (
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={onOpenPublishDialog}
              disabled={!isReadyToPublish}
              className="text-xs font-bold min-h-[38px]"
              aria-label="Publicar tienda virtual"
            >
              Publicar tienda
            </Button>
          )}

          {!isReadOnly && status === 'published' && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onOpenUnpublishDialog}
              className="text-xs font-bold text-amber-700 dark:text-amber-400 border-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/20 min-h-[38px]"
              aria-label="Despublicar tienda virtual"
            >
              Despublicar
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
};
