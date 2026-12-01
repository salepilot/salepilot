import React, { useRef, useState } from 'react';
import { AlertBanner, Badge, Button, Dialog, Skeleton, Icon, TextLink } from '@/shared/ui';
import { ApiError, newIdempotencyKey } from '@/shared/api';
import { withRequestId } from '@/shared/api/errors';
import { useSession } from '@/shared/session';
import { useOnlineStatus } from '@/shared/hooks/useOnlineStatus';
import { panelPath } from '@/shared/navigation';
import { can } from '@/shared/permissions';
import { formatDateTime, formatNumber, useTranslation } from '@/shared/i18n';
import {
  ENTITY_LABEL,
  EXPORT_ACTIVE_STATUSES,
  EXPORT_STATUS_LABEL,
  EXPORT_STATUS_VARIANT,
  TRANSFER_ERROR_CODES,
} from '../api/dataTransfer.constants';
import type { TransferEntity } from '../api/mappers';
import { useCreateExport, useExportJob } from '../api/useDataTransfer';

interface ExportButtonProps {
  entity: TransferEntity;
  /** Filtros de la pantalla (los mismos que ve la persona); el servidor decide qué filas salen. */
  filters?: Record<string, string>;
  className?: string;
}

/**
 * Botón «Exportar CSV» para cualquier lista. El servidor genera el archivo; aquí solo se pide,
 * se muestra el avance y se ofrece la descarga. Solo lo ven propietario y administrador.
 */
export const ExportButton: React.FC<ExportButtonProps> = ({ entity, filters, className }) => {
  const { t } = useTranslation();
  const { user } = useSession();
  const isOnline = useOnlineStatus();
  const createExport = useCreateExport();
  const [isOpen, setIsOpen] = useState(false);
  const [jobId, setJobId] = useState<string | null>(null);
  /** Mismo intento = misma clave; se renueva al abrir de nuevo. */
  const idempotencyKey = useRef(newIdempotencyKey());
  const job = useExportJob(jobId).data;

  if (!user?.role || !can(user.role, 'data:manage')) return null;

  const start = () => {
    createExport.mutate(
      filters ? { entity, filters, idempotencyKey: idempotencyKey.current } : { entity, idempotencyKey: idempotencyKey.current },
      { onSuccess: (created) => setJobId(created.id) },
    );
  };

  const open = () => {
    idempotencyKey.current = newIdempotencyKey();
    createExport.reset();
    setJobId(null);
    setIsOpen(true);
    start();
  };

  const error = createExport.error;
  const trialExpired = error instanceof ApiError && error.code === TRANSFER_ERROR_CODES.trialExpired;
  const isWorking = createExport.isPending || (job !== undefined && EXPORT_ACTIVE_STATUSES.includes(job.status));

  return (
    <>
      <Button variant="outline" onClick={open} disabled={!isOnline} className={className}>
        <Icon name="Download" size={16} className="mr-1.5" /> {t('dataTransfer.export.button')}
      </Button>
      <Dialog isOpen={isOpen} onClose={() => setIsOpen(false)} maxWidth="sm" title={t('dataTransfer.export.title', { entity: t(ENTITY_LABEL[entity]) })} description={t('dataTransfer.export.desc')}>
        <div className="space-y-4" aria-live="polite">
          {isWorking && (
            <div role="status" aria-busy="true" className="space-y-2">
              <span className="sr-only">{t('dataTransfer.export.inProgress')}</span>
              <Skeleton className="h-5 w-56" />
              <Skeleton className="h-5 w-40" />
            </div>
          )}

          {trialExpired && (
            <AlertBanner variant="warning" title={t('dataTransfer.export.trialExpiredTitle')} description={t('dataTransfer.export.trialExpiredDesc')}>
              <TextLink to={panelPath.billing()} tone="inherit" className="text-sm">
                {t('dataTransfer.choosePlan')}
              </TextLink>
            </AlertBanner>
          )}
          {error && !trialExpired && <AlertBanner variant="danger" title={withRequestId(t('dataTransfer.export.error'), error, t('errors.requestId'))} />}

          {job && !isWorking && (
            <div className="space-y-2">
              <Badge variant={EXPORT_STATUS_VARIANT[job.status]}>{t(EXPORT_STATUS_LABEL[job.status])}</Badge>
              {job.status === 'ready' && job.downloadUrl && (
                <div className="text-sm">
                  <TextLink href={job.downloadUrl} underline="always">
                    {t('dataTransfer.export.download')}
                  </TextLink>
                  {job.rowCount !== null && <p className="text-xs text-[var(--color-text-muted)]">{t(job.rowCount === 1 ? 'dataTransfer.rows_one' : 'dataTransfer.rows_other', { count: formatNumber(job.rowCount) })}</p>}
                  {job.expiresAt && <p className="text-xs text-[var(--color-text-muted)]">{t('dataTransfer.export.expiresAt', { date: formatDateTime(job.expiresAt) })}</p>}
                </div>
              )}
              {(job.status === 'failed' || job.status === 'expired') && <p className="text-sm text-[var(--color-text-muted)]">{t('dataTransfer.export.retryHint')}</p>}
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => setIsOpen(false)}><Icon name="X" size="sm" />
              {t('dataTransfer.close')}
            </Button>
            {!isWorking && !trialExpired && (error || job?.status === 'failed' || job?.status === 'expired') && (
              <Button onClick={open}><Icon name="RefreshCw" size="sm" />{t('dataTransfer.retry')}</Button>
            )}
          </div>
        </div>
      </Dialog>
    </>
  );
};
