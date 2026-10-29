import React, { useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Sparkles } from 'lucide-react';
import { FormField, Input, Select, Switch, Button } from '@/shared/ui';
import { storeAssistantSchema } from '../model/validation';
import type { StoreAssistantSettings } from '../api/types';

interface AssistantSectionProps {
  initialData: StoreAssistantSettings;
  version: number;
  isReadOnly: boolean;
  isSaving: boolean;
  onSave: (data: StoreAssistantSettings) => void;
  onDirtyChange: (isDirty: boolean) => void;
}

type AssistantFormData = z.infer<typeof storeAssistantSchema>;

export const AssistantSection: React.FC<AssistantSectionProps> = ({
  initialData,
  isReadOnly,
  isSaving,
  onSave,
  onDirtyChange,
}) => {
  const {
    register,
    handleSubmit,
    control,
    reset,
    watch,
    formState: { errors, isDirty },
  } = useForm<AssistantFormData>({
    resolver: zodResolver(storeAssistantSchema),
    defaultValues: initialData,
  });

  const isEnabled = watch('enabled');

  useEffect(() => {
    reset(initialData);
  }, [initialData, reset]);

  useEffect(() => {
    onDirtyChange(isDirty);
  }, [isDirty, onDirtyChange]);

  const onSubmit = (data: AssistantFormData) => {
    onSave({
      enabled: data.enabled,
      greeting: data.greeting || '',
      personality: data.personality,
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate aria-label="Asistente de compras con IA">
      <div className="border-b border-[var(--color-border)] pb-3">
        <h3 className="text-base font-bold text-[var(--color-text)] flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-[var(--color-primary)]" aria-hidden="true" />
          Asistente de Compras en la Tienda
        </h3>
        <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
          Configura el asistente inteligente que guía a tus compradores, responde dudas del catálogo y facilita el traspaso a un asesor humano.
        </p>
      </div>

      <div className="p-4 bg-[var(--color-surface-subtle)] border border-[var(--color-border)] rounded-2xl flex items-center justify-between gap-4">
        <div>
          <h4 className="text-sm font-bold text-[var(--color-text)]">Activar Asistente Flotante</h4>
          <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
            Muestra el botón flotante en la esquina inferior de la tienda para que tus clientes interactúen.
          </p>
        </div>

        <Controller
          name="enabled"
          control={control}
          render={({ field }) => (
            <Switch
              checked={field.value}
              onChange={(e) => field.onChange(e.target.checked)}
              disabled={isReadOnly}
              aria-label="Activar o desactivar asistente en la tienda"
            />
          )}
        />
      </div>

      {isEnabled && (
        <div className="space-y-4">
          <FormField
            label="Mensaje de Saludo Inicial"
            error={errors.greeting?.message}
            hint="Primer mensaje que saluda al comprador al abrir el panel de asistencia"
          >
            <Input
              {...register('greeting')}
              disabled={isReadOnly}
              placeholder="¡Hola! Te ayudo a encontrar lo que buscas o resolver dudas de tu compra."
            />
          </FormField>

          <FormField
            label="Personalidad y Tono de Atención"
            error={errors.personality?.message}
            hint="Ajusta el estilo de respuesta a la voz de tu marca"
          >
            <Controller
              name="personality"
              control={control}
              render={({ field }) => (
                <Select {...field} disabled={isReadOnly} aria-label="Personalidad del asistente">
                  <option value="friendly">Cercano y Entusiasta (Recomendado para retail y moda)</option>
                  <option value="formal">Profesional y Formal (Para B2B, salud o legal)</option>
                  <option value="minimal">Directo y Minimalista (Respuestas muy concisas)</option>
                </Select>
              )}
            />
          </FormField>
        </div>
      )}

      {!isReadOnly && (
        <div className="pt-2 flex justify-end">
          <Button
            type="submit"
            variant="primary"
            isLoading={isSaving}
            disabled={!isDirty}
            aria-label="Guardar configuración del asistente"
          >
            Guardar cambios
          </Button>
        </div>
      )}
    </form>
  );
};
