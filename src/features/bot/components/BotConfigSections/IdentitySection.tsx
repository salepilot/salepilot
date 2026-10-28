import React from 'react';
import type { UseFormRegister, FieldErrors, UseFormWatch } from 'react-hook-form';
import type { BotConfigFormValues } from '../../model/validation';
import { FormField, Input, Textarea, Select } from '@/shared/ui';
import { CharCounter } from '../CharCounter';

interface IdentitySectionProps {
  register: UseFormRegister<BotConfigFormValues>;
  errors: FieldErrors<BotConfigFormValues>;
  watch: UseFormWatch<BotConfigFormValues>;
  readOnly?: boolean;
}

export const IdentitySection: React.FC<IdentitySectionProps> = ({
  register,
  errors,
  watch,
  readOnly = false,
}) => {
  const welcomeMessage = watch('welcomeMessage') || '';

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-base font-bold text-[var(--color-text)]">Identidad del Bot</h3>
        <p className="text-xs text-[var(--color-text-muted)]">Define cómo se presentará el asistente virtual ante tus clientes.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <FormField
          label="Nombre del Bot"
          error={errors.botName?.message}
          hint="Nombre público visible en chats y encabezados"
        >
          <Input
            {...register('botName')}
            disabled={readOnly}
            placeholder="Ej: Asistente SalePilot"
          />
        </FormField>

        <FormField
          label="Idioma de Atención"
          error={errors.language?.message}
          hint="Región y dialecto principal"
        >
          <Select {...register('language')} disabled={readOnly}>
            <option value="es-CO">Español (Colombia - es-CO)</option>
            <option value="es-MX">Español (México - es-MX)</option>
            <option value="es-ES">Español (España - es-ES)</option>
          </Select>
        </FormField>
      </div>

      <FormField
        label="Tono de Conversación"
        error={errors.tone?.message}
        hint="Determina la cercanía y formalidad del vocabulario"
      >
        <Select {...register('tone')} disabled={readOnly}>
          <option value="cercano">Cercano y Amigable (Recomendado para retail)</option>
          <option value="formal">Formal y Corporativo</option>
          <option value="neutro">Neutro e Informativo</option>
        </Select>
      </FormField>

      <div>
        <FormField
          label="Saludo Inicial / Mensaje de Bienvenida"
          error={errors.welcomeMessage?.message}
          hint="Primer mensaje que recibe el cliente al abrir una conversación"
        >
          <Textarea
            {...register('welcomeMessage')}
            rows={3}
            disabled={readOnly}
            placeholder="¡Hola! Bienvenid@ a nuestra tienda..."
          />
        </FormField>
        <div className="mt-1">
          <CharCounter current={welcomeMessage.length} max={300} />
        </div>
      </div>
    </div>
  );
};
