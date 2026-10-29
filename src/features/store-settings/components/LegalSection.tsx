import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Info } from 'lucide-react';
import { FormField, Input, Textarea, Button } from '@/shared/ui';
import { storeLegalSchema } from '../model/validation';
import type { StoreLegalSettings } from '../api/types';

interface LegalSectionProps {
  initialData: StoreLegalSettings;
  version: number;
  isReadOnly: boolean;
  isSaving: boolean;
  onSave: (data: StoreLegalSettings) => void;
  onDirtyChange: (isDirty: boolean) => void;
}

export const LegalSection: React.FC<LegalSectionProps> = ({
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
  } = useForm<StoreLegalSettings>({
    resolver: zodResolver(storeLegalSchema),
    defaultValues: initialData,
  });

  useEffect(() => {
    reset(initialData);
  }, [initialData, reset]);

  useEffect(() => {
    onDirtyChange(isDirty);
  }, [isDirty, onDirtyChange]);

  const onSubmit = (data: StoreLegalSettings) => {
    onSave(data);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate aria-label="Datos legales del vendedor">
      <div className="border-b border-[var(--color-border)] pb-3">
        <h3 className="text-base font-bold text-[var(--color-text)]">Datos Legales y Fiscales del Vendedor</h3>
        <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
          Obligatorios en Colombia (Ley 1480 de 2011 y Circular Única SIC). Visibles en el pie de página y checkout.
        </p>
      </div>

      {/* Explicit Legal Disclaimer */}
      <div className="p-3.5 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50 rounded-xl flex items-start gap-2.5 text-xs text-blue-900 dark:text-blue-200">
        <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <span className="font-bold">Aviso de responsabilidad legal: </span>
          <span>
            Los datos legales, fiscales y enlaces regulatorios deben ser provistos auténticamente por tu empresa y validados con tu asesoría jurídica. SalePilot no genera ni inventa información legal.
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <FormField
          label="Razón Social Completa"
          error={errors.companyName?.message}
          required
          hint="Nombre de la sociedad o persona natural registrada ante DIAN"
        >
          <Input
            {...register('companyName')}
            disabled={isReadOnly}
            placeholder="Ej: Distribuidora Andina S.A.S."
          />
        </FormField>

        <FormField
          label="NIT / Identificación Tributaria"
          error={errors.nit?.message}
          required
          hint="Incluye dígito de verificación"
        >
          <Input
            {...register('nit')}
            disabled={isReadOnly}
            placeholder="Ej: 900.123.456-7"
          />
        </FormField>
      </div>

      <FormField
        label="Dirección Fiscal y Notificaciones"
        error={errors.address?.message}
        required
        hint="Dirección física completa donde opera el establecimiento de comercio"
      >
        <Input
          {...register('address')}
          disabled={isReadOnly}
          placeholder="Ej: Carrera 7 # 71-21, Torre B, Bogotá D.C."
        />
      </FormField>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <FormField
          label="Teléfono de Atención / PQR"
          error={errors.phone?.message}
          required
          hint="Línea telefónica directa de contacto"
        >
          <Input
            {...register('phone')}
            disabled={isReadOnly}
            placeholder="+57 (601) 300-0000"
          />
        </FormField>

        <FormField
          label="Correo de Atención / Soporte"
          error={errors.supportEmail?.message}
          required
          hint="Buzón de recepción de PQR y servicio al cliente"
        >
          <Input
            type="email"
            {...register('supportEmail')}
            disabled={isReadOnly}
            placeholder="pqrs@empresa.co"
          />
        </FormField>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <FormField
          label="Canal Web de PQR (URL)"
          error={errors.pqrChannelUrl?.message}
          required
          hint="Enlace a formulario o mecanismo web de radicación de PQR"
        >
          <Input
            {...register('pqrChannelUrl')}
            disabled={isReadOnly}
            placeholder="https://empresa.co/pqr"
          />
        </FormField>

        <FormField
          label="Términos y Condiciones (URL)"
          error={errors.termsUrl?.message}
          required
          hint="Enlace público al documento de términos de uso"
        >
          <Input
            {...register('termsUrl')}
            disabled={isReadOnly}
            placeholder="https://empresa.co/terminos"
          />
        </FormField>

        <FormField
          label="Aviso de Privacidad (URL)"
          error={errors.privacyUrl?.message}
          required
          hint="Enlace público a la política de privacidad"
        >
          <Input
            {...register('privacyUrl')}
            disabled={isReadOnly}
            placeholder="https://empresa.co/privacidad"
          />
        </FormField>
      </div>

      <FormField
        label="Texto de Autorización de Datos (Ley 1581 de 2012)"
        error={errors.dataAuthorizationText?.message}
        required
        hint="Cláusula explícita que acepta el comprador antes de finalizar su compra"
      >
        <Textarea
          {...register('dataAuthorizationText')}
          disabled={isReadOnly}
          rows={3}
          placeholder="Redacta la cláusula de consentimiento previo, libre e informado para tratamiento de datos personales..."
        />
      </FormField>

      {!isReadOnly && (
        <div className="pt-2 flex justify-end">
          <Button
            type="submit"
            variant="primary"
            isLoading={isSaving}
            disabled={!isDirty}
            aria-label="Guardar datos legales"
          >
            Guardar cambios
          </Button>
        </div>
      )}
    </form>
  );
};
