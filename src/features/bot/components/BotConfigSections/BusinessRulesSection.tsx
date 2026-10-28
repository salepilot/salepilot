import React from 'react';
import type { UseFormRegister, FieldErrors, UseFormWatch, Control } from 'react-hook-form';
import { Controller } from 'react-hook-form';
import type { BotConfigFormValues } from '../../model/validation';
import { FormField, Input, Textarea, Select, Switch } from '@/shared/ui';
import { CharCounter } from '../CharCounter';

interface BusinessRulesSectionProps {
  register: UseFormRegister<BotConfigFormValues>;
  errors: FieldErrors<BotConfigFormValues>;
  watch: UseFormWatch<BotConfigFormValues>;
  control: Control<BotConfigFormValues>;
  readOnly?: boolean;
}

export const BusinessRulesSection: React.FC<BusinessRulesSectionProps> = ({
  register,
  errors,
  watch,
  control,
  readOnly = false,
}) => {
  const shippingPolicy = watch('shippingPolicy') || '';
  const returnPolicy = watch('returnPolicy') || '';
  const outsideHoursMessage = watch('outsideHoursMessage') || '';

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-base font-bold text-[var(--color-text)]">Reglas del Negocio</h3>
        <p className="text-xs text-[var(--color-text-muted)]">Configura las políticas comerciales y horarios de atención comercial.</p>
      </div>

      <div>
        <FormField
          label="Política de Envíos"
          error={errors.shippingPolicy?.message}
          hint="Información de tiempos de entrega, cobertura y costos que informará el bot"
        >
          <Textarea
            {...register('shippingPolicy')}
            rows={3}
            disabled={readOnly}
            placeholder="Envíos nacionales en 2 a 4 días hábiles..."
          />
        </FormField>
        <div className="mt-1">
          <CharCounter current={shippingPolicy.length} max={500} />
        </div>
      </div>

      <div>
        <FormField
          label="Política de Devoluciones y Garantías"
          error={errors.returnPolicy?.message}
          hint="Términos para cambios y garantía según legislación (Ley 1480)"
        >
          <Textarea
            {...register('returnPolicy')}
            rows={3}
            disabled={readOnly}
            placeholder="Devoluciones sin costo adicional en 30 días..."
          />
        </FormField>
        <div className="mt-1">
          <CharCounter current={returnPolicy.length} max={500} />
        </div>
      </div>

      <div className="p-4 bg-[var(--color-surface-subtle)] rounded-2xl border border-[var(--color-border)] space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h4 className="text-sm font-bold text-[var(--color-text)]">Horario de Atención del Bot</h4>
            <p className="text-xs text-[var(--color-text-muted)]">Activa la respuesta automática fuera de horario laboral.</p>
          </div>
          <Controller
            name="businessHours.enabled"
            control={control}
            render={({ field }) => (
              <Switch
                checked={field.value}
                onChange={field.onChange}
                disabled={readOnly}
                aria-label="Activar horario comercial"
              />
            )}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <FormField label="Zona Horaria">
            <Select {...register('businessHours.timezone')} disabled={readOnly}>
              <option value="America/Bogota">América / Bogotá (GMT-5)</option>
              <option value="America/Mexico_City">América / Ciudad de México (GMT-6)</option>
              <option value="Europe/Madrid">Europa / Madrid (GMT+1)</option>
            </Select>
          </FormField>
        </div>

        <div>
          <FormField
            label="Mensaje Fuera de Horario"
            error={errors.outsideHoursMessage?.message}
            hint="Respuesta enviada cuando el cliente escribe fuera de horario comercial"
          >
            <Textarea
              {...register('outsideHoursMessage')}
              rows={2}
              disabled={readOnly}
              placeholder="En este momento estamos fuera de horario..."
            />
          </FormField>
          <div className="mt-1">
            <CharCounter current={outsideHoursMessage.length} max={300} />
          </div>
        </div>
      </div>
    </div>
  );
};
