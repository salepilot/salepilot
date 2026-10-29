import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { FormField, Input, Textarea, Button } from '@/shared/ui';
import { storeProfileSchema } from '../model/validation';
import type { StoreProfileSettings } from '../api/types';

interface ProfileSectionProps {
  initialData: StoreProfileSettings;
  version: number;
  isReadOnly: boolean;
  isSaving: boolean;
  onSave: (data: StoreProfileSettings) => void;
  onDirtyChange: (isDirty: boolean) => void;
}

type ProfileFormData = z.infer<typeof storeProfileSchema>;

export const ProfileSection: React.FC<ProfileSectionProps> = ({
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
  } = useForm<ProfileFormData>({
    resolver: zodResolver(storeProfileSchema),
    defaultValues: initialData,
  });

  useEffect(() => {
    reset(initialData);
  }, [initialData, reset]);

  useEffect(() => {
    onDirtyChange(isDirty);
  }, [isDirty, onDirtyChange]);

  const onSubmit = (data: ProfileFormData) => {
    onSave({
      businessName: data.businessName,
      description: data.description || '',
      contactPhone: data.contactPhone,
      contactEmail: data.contactEmail,
      logoUrl: data.logoUrl || '',
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate aria-label="Identidad de la tienda">
      <div className="border-b border-[var(--color-border)] pb-3">
        <h3 className="text-base font-bold text-[var(--color-text)]">Identidad y Perfil Comercial</h3>
        <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
          Define el nombre público, descripción de presentación y canales de contacto directo para tus clientes.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <FormField
          label="Nombre Comercial de la Tienda"
          error={errors.businessName?.message}
          required
          hint="Nombre de marca visible en la cabecera y título"
        >
          <Input
            {...register('businessName')}
            disabled={isReadOnly}
            placeholder="Ej: Calzado & Deportes Andina"
          />
        </FormField>

        <FormField
          label="URL del Logo (HTTPS)"
          error={errors.logoUrl?.message}
          hint="Enlace seguro a tu imagen de marca (PNG, SVG o WebP)"
        >
          <Input
            {...register('logoUrl')}
            disabled={isReadOnly}
            placeholder="https://tudominio.co/logo.png"
          />
        </FormField>
      </div>

      <FormField
        label="Descripción Corta"
        error={errors.description?.message}
        hint="Breve presentación de tus productos o lema comercial"
      >
        <Textarea
          {...register('description')}
          disabled={isReadOnly}
          rows={3}
          placeholder="Ej: Tienda especializada en ropa y accesorios deportivos con despacho a toda Colombia."
        />
      </FormField>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <FormField
          label="Teléfono Comercial"
          error={errors.contactPhone?.message}
          required
          hint="Línea de atención telefónica o celular"
        >
          <Input
            {...register('contactPhone')}
            disabled={isReadOnly}
            placeholder="+57 (601) 300-0000"
          />
        </FormField>

        <FormField
          label="Correo Comercial"
          error={errors.contactEmail?.message}
          required
          hint="Correo para consultas de clientes"
        >
          <Input
            type="email"
            {...register('contactEmail')}
            disabled={isReadOnly}
            placeholder="ventas@mitienda.co"
          />
        </FormField>
      </div>

      {!isReadOnly && (
        <div className="pt-2 flex justify-end">
          <Button
            type="submit"
            variant="primary"
            isLoading={isSaving}
            disabled={!isDirty}
            aria-label="Guardar perfil comercial"
          >
            Guardar cambios
          </Button>
        </div>
      )}
    </form>
  );
};
