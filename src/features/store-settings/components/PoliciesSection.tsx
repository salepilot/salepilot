import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ShieldCheck } from 'lucide-react';
import { FormField, Textarea, Button } from '@/shared/ui';
import { storePoliciesSchema } from '../model/validation';
import type { StorePoliciesSettings } from '../api/types';

interface PoliciesSectionProps {
  initialData: StorePoliciesSettings;
  version: number;
  isReadOnly: boolean;
  isSaving: boolean;
  onSave: (data: StorePoliciesSettings) => void;
  onDirtyChange: (isDirty: boolean) => void;
}

type PoliciesFormData = z.infer<typeof storePoliciesSchema>;

export const PoliciesSection: React.FC<PoliciesSectionProps> = ({
  initialData,
  isReadOnly,
  isSaving,
  onSave,
  onDirtyChange,
}) => {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<PoliciesFormData>({
    resolver: zodResolver(storePoliciesSchema),
    defaultValues: initialData,
  });

  useEffect(() => {
    reset(initialData);
  }, [initialData, reset]);

  useEffect(() => {
    onDirtyChange(isDirty);
  }, [isDirty, onDirtyChange]);

  const onSubmit = (data: PoliciesFormData) => {
    onSave({
      shipping: data.shipping,
      returns: data.returns,
      warranty: data.warranty,
      rightOfWithdrawal: data.rightOfWithdrawal,
      paymentReversal: data.paymentReversal || '',
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate aria-label="Políticas comerciales">
      <div className="border-b border-[var(--color-border)] pb-3">
        <h3 className="text-base font-bold text-[var(--color-text)]">Políticas Comerciales y Garantías</h3>
        <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
          Estatuto del Consumidor (Ley 1480 de 2011, Ley 2439 de 2024 y Decreto 587 de 2016).
        </p>
      </div>

      <div className="p-3.5 bg-amber-500/10 border border-amber-500/20 rounded-xl flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
        <ShieldCheck className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <span className="font-bold">Normativa del consumidor: </span>
          <span>
            Las políticas deben definir claramente tiempos, costos de flete por devolución, causales y procedimientos. No dejes campos vacíos ni uses textos ambiguos.
          </span>
        </div>
      </div>

      <FormField
        label="Política de Envíos y Entregas"
        error={errors.shipping?.message}
        required
        hint="Tiempos estimados, transportadoras, cobertura geográfica y procedimiento ante demoras"
      >
        <Textarea
          {...register('shipping')}
          disabled={isReadOnly}
          rows={3}
          placeholder="Describe la política de despacho, plazos en días hábiles y condiciones de entrega..."
        />
      </FormField>

      <FormField
        label="Política de Devoluciones y Cambios"
        error={errors.returns?.message}
        required
        hint="Plazo máximo de solicitud, estado del producto (empaque, etiquetas) y costos de transporte"
      >
        <Textarea
          {...register('returns')}
          disabled={isReadOnly}
          rows={3}
          placeholder="Indica el procedimiento, canales habilitados y plazos para solicitar cambios o devoluciones..."
        />
      </FormField>

      <FormField
        label="Política de Garantía Legal"
        error={errors.warranty?.message}
        required
        hint="Término de garantía por defecto de calidad, idoneidad y seguridad del bien"
      >
        <Textarea
          {...register('warranty')}
          disabled={isReadOnly}
          rows={3}
          placeholder="Especifica los meses o días de vigencia de la garantía y pasos para hacerla efectiva..."
        />
      </FormField>

      <FormField
        label="Procedimiento de Derecho de Retracto (Ley 1480/2011 y Ley 2439/2024)"
        error={errors.rightOfWithdrawal?.message}
        required
        hint="Término legal (mínimo 5 días hábiles siguientes a la entrega) y devolución del 100% del dinero"
      >
        <Textarea
          {...register('rightOfWithdrawal')}
          disabled={isReadOnly}
          rows={3}
          placeholder="Describe el derecho del consumidor a retractarse de compras a distancia y el trámite de reintegro..."
        />
      </FormField>

      <FormField
        label="Procedimiento de Reversión de Pagos (Decreto 587 de 2016)"
        error={errors.paymentReversal?.message}
        hint="Aplica a ventas electrónicas con tarjeta, PSE o débito ante fraude, producto no recibido o defectuoso"
      >
        <Textarea
          {...register('paymentReversal')}
          disabled={isReadOnly}
          rows={2}
          placeholder="Detalla las causales y los 5 días hábiles para presentar la solicitud de reversión ante el negocio y la entidad financiera..."
        />
      </FormField>

      {!isReadOnly && (
        <div className="pt-2 flex justify-end">
          <Button
            type="submit"
            variant="primary"
            isLoading={isSaving}
            disabled={!isDirty}
            aria-label="Guardar políticas comerciales"
          >
            Guardar cambios
          </Button>
        </div>
      )}
    </form>
  );
};
