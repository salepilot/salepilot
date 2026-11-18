import React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ApiError } from '@/shared/api';
import { Badge, Button, ErrorState, FormField, Icon, Input } from '@/shared/ui';
import { t, useTranslation } from '@/shared/i18n';
import { useOnlineStatus } from '@/shared/hooks';
import type { TranslationKey } from '@/shared/i18n/types';
import { CONNECT_NAME_MAX, CONNECT_NAME_MIN, FEATURE_NOT_IN_PLAN_CODE, PLAN_LIMIT_CODE } from '../channels.constants';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';

export interface ConnectOption<Id extends string> {
  id: Id;
  label: TranslationKey;
  /** Qué necesitas tener listo antes de conectar esta opción. */
  hint?: TranslationKey;
  /** Pasos de la conexión con este proveedor, en el orden en que los vivirá el usuario. */
  steps?: readonly TranslationKey[];
  /** Aviso que acompaña a los pasos de esta opción (por ejemplo, costos del proveedor). */
  notice?: TranslationKey;
  color: string;
  icon: React.ReactNode;
  /** El plan activo no incluye esta opción: se muestra deshabilitada y con su motivo. */
  locked?: boolean;
  /** No se autoriza en el proveedor: la opción pasa a un segundo paso (credenciales o webhook propio). */
  nextStep?: boolean;
}

interface ConnectFormProps<Id extends string> {
  legend: string;
  nameLabel: string;
  options: readonly ConnectOption<Id>[];
  planLimitTitle: string;
  onSubmit: (id: Id, name: string) => Promise<void>;
  onClose: () => void;
  isPending: boolean;
  error: Error | null;
  /** Contenido justo bajo las opciones (por ejemplo, una nota sobre lo que no se conecta aquí). */
  afterOptions?: React.ReactNode;
}

const connectSchema = () =>
  z.object({
    optionId: z.string().min(1),
    name: z
      .string()
      .trim()
      .min(CONNECT_NAME_MIN, t('settings.connect.errName'))
      .max(CONNECT_NAME_MAX, t('settings.connect.errNameLong', { max: CONNECT_NAME_MAX })),
  });

type ConnectFormValues = z.infer<ReturnType<typeof connectSchema>>;

const isPaywallError = (error: Error | null): boolean =>
  error instanceof ApiError && (error.code === PLAN_LIMIT_CODE || error.code === FEATURE_NOT_IN_PLAN_CODE);

/**
 * Formulario común de conexión (canales e integraciones): se elige la opción y su nombre, y el
 * servidor devuelve la dirección de autorización del proveedor. El navegador no recibe secretos.
 */
export const ConnectForm = <Id extends string>({
  legend,
  nameLabel,
  options,
  planLimitTitle,
  onSubmit,
  onClose,
  isPending,
  error,
  afterOptions,
}: ConnectFormProps<Id>): React.ReactElement => {
  const { t: translate } = useTranslation();
  const isOnline = useOnlineStatus();
  const firstAvailable = options.find((option) => !option.locked) ?? options[0];
  const { register, handleSubmit, getValues, setValue, control, formState } = useForm<ConnectFormValues>({
    resolver: zodResolver(connectSchema()),
    defaultValues: { optionId: firstAvailable?.id ?? '', name: firstAvailable ? t(firstAvailable.label) : '' },
  });

  const submit = handleSubmit(async (values) => {
    const selected = options.find((option) => option.id === values.optionId);
    if (!selected || selected.locked) return;
    try {
      await onSubmit(selected.id, values.name.trim());
    } catch {
      // El error se muestra abajo desde `error`
    }
  });

  /** Al cambiar de opción se sugiere su nombre, sin pisar un nombre ya personalizado. */
  const handleOptionChange = (nextId: string) => {
    const current = getValues('name').trim();
    const defaults = options.map((option) => t(option.label));
    const next = options.find((option) => option.id === nextId);
    if (next && (!current || defaults.includes(current))) setValue('name', t(next.label));
  };

  const selectedOptionId = useWatch({ control, name: 'optionId' });
  const selectedOption = options.find((option) => option.id === selectedOptionId);
  const selectedSteps = selectedOption?.steps ?? [];
  const hasNextStep = selectedOption?.nextStep === true;

  const renderOption = (option: ConnectOption<Id>) => (
    <label
      key={option.id}
      className="flex items-center gap-3 p-3 min-h-[56px] rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] cursor-pointer has-[:checked]:border-[var(--color-primary)] has-[:checked]:ring-2 has-[:checked]:ring-[var(--color-primary)] has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-70"
    >
      <input
        type="radio"
        value={option.id}
        disabled={option.locked === true}
        className="h-4 w-4 accent-[var(--color-primary)]"
        {...register('optionId', { onChange: (event: React.ChangeEvent<HTMLInputElement>) => handleOptionChange(event.target.value) })}
      />
      <span className={`p-2 rounded-lg ${option.color}`}>{option.icon}</span>
      <span className="flex flex-col items-start gap-1 min-w-0">
        <span className="text-sm font-semibold text-[var(--color-text)]">{translate(option.label)}</span>
        {option.hint && <span className="text-xs text-[var(--color-text-muted)]">{translate(option.hint)}</span>}
        {option.locked && (
          <Badge variant="warning" className="gap-1 text-xs">
            <Icon name="Lock" size={12} /> {translate('settings.connect.planLocked')}
          </Badge>
        )}
      </span>
    </label>
  );

  const errorTitle = isPaywallError(error) ? planLimitTitle : translate('settings.connect.error');

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="space-y-5">
      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold text-[var(--color-text)] mb-2">{legend}</legend>
        <div className={RESPONSIVE_GRID.form}>{options.map((option) => renderOption(option))}</div>
        {afterOptions}
      </fieldset>

      {selectedSteps.length > 0 && (
        <section aria-labelledby="connect-steps-title" className="space-y-2 rounded-xl bg-[var(--color-surface-subtle)] p-3">
          <h2 id="connect-steps-title" className="text-sm font-semibold text-[var(--color-text)]">
            {translate('settings.connect.stepsTitle')}
          </h2>
          <ol className="list-decimal space-y-1 pl-5 text-xs text-[var(--color-text-muted)]">
            {selectedSteps.map((step) => (
              <li key={step}>{translate(step)}</li>
            ))}
          </ol>
        </section>
      )}

      {selectedOption?.notice && (
        <p className="flex items-start gap-2 text-xs text-[var(--color-text-muted)] bg-[var(--color-surface-subtle)] p-3 rounded-xl">
          <Icon name="Info" size={16} className="shrink-0 text-[var(--color-info)]" />
          <span>{translate(selectedOption.notice)}</span>
        </p>
      )}

      <FormField label={nameLabel} error={formState.errors.name?.message} required>
        <Input maxLength={CONNECT_NAME_MAX} autoComplete="off" {...register('name')} />
      </FormField>

      <p className="flex items-start gap-2 text-xs text-[var(--color-text-muted)] bg-[var(--color-surface-subtle)] p-3 rounded-xl">
        <Icon name="ShieldCheck" size={16} className="shrink-0 text-[var(--color-success)]" />
        <span>{translate(hasNextStep ? 'settings.connect.nextStepNotice' : 'settings.connect.secureNotice')}</span>
      </p>

      {!isOnline && (
        <p role="status" className="flex items-center gap-2 text-xs text-[var(--color-warning-text)]">
          <Icon name="WifiOff" size={14} className="shrink-0" />
          <span>{translate('common.offline')}</span>
        </p>
      )}

      {error && <ErrorState title={errorTitle} message={translate('settings.connect.errorMessage')} error={error} />}

      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onClose}>
          <Icon name="X" size={14} />
          <span>{translate('settings.connect.cancel')}</span>
        </Button>
        <Button type="submit" variant="primary" isLoading={isPending} disabled={!isOnline}>
          <Icon name="ArrowRight" size={14} />
          <span>{translate(hasNextStep ? 'settings.connect.continueNext' : 'settings.connect.continue')}</span>
        </Button>
      </div>
    </form>
  );
};
