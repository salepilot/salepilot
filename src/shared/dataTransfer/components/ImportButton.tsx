import React, { useEffect, useRef, useState } from 'react';
import { AlertBanner, Badge, Button, Checkbox, Dialog, Skeleton, Icon, TextLink } from '@/shared/ui';
import { ApiError, newIdempotencyKey } from '@/shared/api';
import { withRequestId } from '@/shared/api/errors';
import { useSession } from '@/shared/session';
import { useOnlineStatus } from '@/shared/hooks/useOnlineStatus';
import { panelPath } from '@/shared/navigation';
import { can } from '@/shared/permissions';
import { formatNumber, useTranslation } from '@/shared/i18n';
import { downloadCsv } from '../csv';
import {
  CSV_ACCEPT,
  ENTITIES_WITH_AUTHORIZATION,
  ENTITY_IMPORT_HINT,
  ENTITY_LABEL,
  ENTITY_TEMPLATE,
  IMPORT_ACTIVE_STATUSES,
  IMPORT_STATUS_LABEL,
  IMPORT_STATUS_VARIANT,
  TRANSFER_ERROR_CODES,
} from '../api/dataTransfer.constants';
import type { TransferEntity } from '../api/mappers';
import { useConfirmImport, useCreateImport, useImportJob } from '../api/useDataTransfer';

interface ImportButtonProps {
  entity: TransferEntity;
  /** Se llama una vez cuando la importación termina de aplicarse (por ejemplo, para recargar la lista). */
  onCompleted?: () => void;
  className?: string;
}

/**
 * Botón «Importar CSV» para cualquier lista: subir el archivo, revisar el resultado de la
 * validación en seco y confirmar. Nada se guarda antes de confirmar. Solo propietario y administrador.
 */
export const ImportButton: React.FC<ImportButtonProps> = ({ entity, onCompleted, className }) => {
  const { t } = useTranslation();
  const { user } = useSession();
  const isOnline = useOnlineStatus();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const createImport = useCreateImport();
  const confirmImport = useConfirmImport();
  const [isOpen, setIsOpen] = useState(false);
  const [jobId, setJobId] = useState<string | null>(null);
  const [authorized, setAuthorized] = useState(false);
  const job = useImportJob(jobId).data;
  /** Mismo intento de confirmación = misma clave; se renueva con cada archivo. */
  const idempotencyKey = useRef(newIdempotencyKey());
  const notified = useRef(false);
  const template = ENTITY_TEMPLATE[entity];
  const needsAuthorization = ENTITIES_WITH_AUTHORIZATION.includes(entity);

  useEffect(() => {
    if (job?.status === 'completed' && !notified.current) {
      notified.current = true;
      onCompleted?.();
    }
  }, [job?.status, onCompleted]);

  if (!user?.role || !can(user.role, 'data:manage')) return null;

  const reset = () => {
    createImport.reset();
    confirmImport.reset();
    setJobId(null);
    notified.current = false;
  };

  const close = () => {
    setIsOpen(false);
    setAuthorized(false);
    reset();
  };

  const handleFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    reset();
    idempotencyKey.current = newIdempotencyKey();
    createImport.mutate(
      needsAuthorization ? { entity, file, authorizationConfirmed: authorized } : { entity, file },
      { onSuccess: (created) => setJobId(created.id) },
    );
  };

  const uploadError = createImport.error;
  const planLimit = uploadError instanceof ApiError && uploadError.code === TRANSFER_ERROR_CODES.planLimitReached;
  const trialExpired = uploadError instanceof ApiError && uploadError.code === TRANSFER_ERROR_CODES.trialExpired;
  const isWorking = createImport.isPending || confirmImport.isPending || (job !== undefined && IMPORT_ACTIVE_STATUSES.includes(job.status));

  return (
    <>
      <Button variant="outline" onClick={() => setIsOpen(true)} disabled={!isOnline} className={className}>
        <Icon name="Upload" size={16} className="mr-1.5" /> {t('dataTransfer.import.button')}
      </Button>
      <Dialog isOpen={isOpen} onClose={close} maxWidth="md" title={t('dataTransfer.import.title', { entity: t(ENTITY_LABEL[entity]) })} description={t('dataTransfer.import.desc')}>
        <div className="space-y-4" aria-live="polite">
          <ol className="list-decimal space-y-1 pl-5 text-sm text-[var(--color-text-muted)]">
            <li>{t('dataTransfer.import.step1')}</li>
            <li>{t('dataTransfer.import.step2')}</li>
            <li>{t('dataTransfer.import.step3')}</li>
          </ol>

          <p className="text-sm text-[var(--color-text-muted)]">{t(ENTITY_IMPORT_HINT[entity])}</p>

          {needsAuthorization && (
            <Checkbox
              checked={authorized}
              onChange={(event) => setAuthorized(event.target.checked)}
              label={t('dataTransfer.import.authorizationLabel')}
              description={t('dataTransfer.import.authorizationPending')}
            />
          )}

          <input type="file" ref={fileInputRef} accept={CSV_ACCEPT} onChange={handleFile} className="hidden" tabIndex={-1} aria-hidden="true" />
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button onClick={() => fileInputRef.current?.click()} isLoading={createImport.isPending} disabled={!isOnline || isWorking || (needsAuthorization && !authorized)}>
              <Icon name="Upload" size={16} className="mr-1.5" /> {t('dataTransfer.import.chooseFile')}
            </Button>
            {template && (
              <Button variant="outline" onClick={() => downloadCsv(template.filename, template.build())}><Icon name="Download" size="sm" />
                {t('dataTransfer.import.template')}
              </Button>
            )}
          </div>

          {planLimit && (
            <AlertBanner variant="warning" title={t('dataTransfer.import.planLimitTitle')} description={t('dataTransfer.import.planLimitDesc')}>
              <TextLink to={panelPath.billing()} tone="inherit" className="text-sm">
                {t('dataTransfer.choosePlan')}
              </TextLink>
            </AlertBanner>
          )}
          {trialExpired && (
            <AlertBanner variant="warning" title={t('dataTransfer.import.trialExpiredTitle')}>
              <TextLink to={panelPath.billing()} tone="inherit" className="text-sm">
                {t('dataTransfer.choosePlan')}
              </TextLink>
            </AlertBanner>
          )}
          {uploadError && !planLimit && !trialExpired && (
            <AlertBanner variant="danger" title={withRequestId(t('dataTransfer.import.uploadError'), uploadError, t('errors.requestId'))} />
          )}

          {job && (
            <section aria-label={t('dataTransfer.import.resultRegion')} className="rounded-xl border border-[var(--color-border)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[var(--color-text)]">{t('dataTransfer.import.resultTitle')}</h3>
                <Badge variant={IMPORT_STATUS_VARIANT[job.status]}>{t(IMPORT_STATUS_LABEL[job.status])}</Badge>
              </div>
              {IMPORT_ACTIVE_STATUSES.includes(job.status) ? (
                <div role="status" aria-busy="true" className="mt-3 space-y-2">
                  <span className="sr-only">{t('common.loading')}</span>
                  <Skeleton className="h-5 w-48" />
                  <Skeleton className="h-5 w-32" />
                </div>
              ) : (
                <dl className="mt-3 grid grid-cols-3 gap-3 text-sm">
                  <div>
                    <dt className="text-xs text-[var(--color-text-muted)]">{t('dataTransfer.import.totalRows')}</dt>
                    <dd className="font-semibold text-[var(--color-text)]">{formatNumber(job.totalRows)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[var(--color-text-muted)]">{t('dataTransfer.import.validRows')}</dt>
                    <dd className="font-semibold text-[var(--color-text)]">{formatNumber(job.validRows)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[var(--color-text-muted)]">{t('dataTransfer.import.invalidRows')}</dt>
                    <dd className="font-semibold text-[var(--color-text)]">{formatNumber(job.invalidRows)}</dd>
                  </div>
                </dl>
              )}

              {job.skippedRows > 0 && (
                <div className="mt-3">
                  <p className="text-sm font-medium text-[var(--color-warning-text)]">{t(job.skippedRows === 1 ? 'dataTransfer.import.skippedTitle_one' : 'dataTransfer.import.skippedTitle_other', { count: formatNumber(job.skippedRows) })}</p>
                  <ul className="mt-1 max-h-32 list-disc space-y-1 overflow-auto pl-5 text-xs text-[var(--color-text-muted)]">
                    {job.warnings.map((warning) => (
                      <li key={`${warning.row}-${warning.message}`}>{t('dataTransfer.import.rowError', { row: warning.row, message: warning.message })}</li>
                    ))}
                  </ul>
                </div>
              )}

              {job.errors.length > 0 && (
                <div className="mt-3">
                  <p className="text-sm font-medium text-[var(--color-danger-text)]">{t('dataTransfer.import.errorsTitle')}</p>
                  <ul className="mt-1 max-h-40 list-disc space-y-1 overflow-auto pl-5 text-xs text-[var(--color-text-muted)]">
                    {job.errors.map((rowError) => (
                      <li key={`${rowError.row}-${rowError.message}`}>{t('dataTransfer.import.rowError', { row: rowError.row, message: rowError.message })}</li>
                    ))}
                  </ul>
                  {job.errorReportUrl && (
                    <TextLink href={job.errorReportUrl} className="mt-2 text-xs" underline="always">
                      {t('dataTransfer.import.errorReport')}
                    </TextLink>
                  )}
                  <p className="mt-2 text-xs text-[var(--color-text-muted)]">{t('dataTransfer.import.fixAndRetry')}</p>
                </div>
              )}

              {job.status === 'ready' && (
                <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                  <Button onClick={() => confirmImport.mutate({ id: job.id, idempotencyKey: idempotencyKey.current })} isLoading={confirmImport.isPending}><Icon name="Check" size="sm" />
                    {t(job.validRows === 1 ? 'dataTransfer.import.confirm_one' : 'dataTransfer.import.confirm_other', { count: formatNumber(job.validRows) })}
                  </Button>
                  <Button variant="outline" onClick={reset} disabled={confirmImport.isPending}><Icon name="Trash2" size="sm" />
                    {t('dataTransfer.import.discard')}
                  </Button>
                </div>
              )}
              {job.status === 'completed' && (
                <p className="mt-3 text-sm text-[var(--color-success-text)]">{t((job.appliedRows ?? job.validRows) === 1 ? 'dataTransfer.import.completed_one' : 'dataTransfer.import.completed_other', { count: formatNumber(job.appliedRows ?? job.validRows) })}</p>
              )}
              {confirmImport.error && (
                <AlertBanner className="mt-3" variant="danger" title={withRequestId(t('dataTransfer.import.confirmError'), confirmImport.error, t('errors.requestId'))} />
              )}
            </section>
          )}

          <div className="flex justify-end">
            <Button variant="outline" onClick={close}><Icon name="X" size="sm" />
              {t('dataTransfer.close')}
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
};
