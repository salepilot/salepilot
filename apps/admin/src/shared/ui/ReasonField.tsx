import type { UseFormRegisterReturn } from 'react-hook-form';
import { z } from 'zod';
import { FormField, Textarea } from '@salepilot/ui';
import { t } from '@/shared/i18n';

/** Motivo de las acciones de escritura (espejo de `CpReasonBody`: 10 a 500). El servidor valida siempre. */
export const REASON_MIN_LENGTH = 10;
export const REASON_MAX_LENGTH = 500;

export const reasonSchema = z
  .string()
  .trim()
  .min(REASON_MIN_LENGTH, t('reasonDialog.reasonTooShort', { min: REASON_MIN_LENGTH }))
  .max(REASON_MAX_LENGTH, t('reasonDialog.reasonTooLong', { max: REASON_MAX_LENGTH }));

export interface ReasonFieldProps {
  registration: UseFormRegisterReturn;
  error: string | undefined;
  length: number;
  disabled: boolean;
}

/** Campo de motivo obligatorio con contador (patrón común de los diálogos de confirmación del Control Plane). */
export const ReasonField = ({ registration, error, length, disabled }: ReasonFieldProps) => (
  <>
    <FormField label={t('reasonDialog.reasonLabel')} hint={t('reasonDialog.reasonHint', { min: REASON_MIN_LENGTH, max: REASON_MAX_LENGTH })} error={error} required>
      <Textarea {...registration} rows={4} disabled={disabled} error={Boolean(error)} className="min-h-[7rem]" />
    </FormField>
    <p className="-mt-2 text-right text-xs text-[var(--color-text-muted)]" aria-hidden="true">
      {t('reasonDialog.reasonCounter', { count: length, max: REASON_MAX_LENGTH })}
    </p>
  </>
);
