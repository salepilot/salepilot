import React, { useState } from 'react';
import type { UseFormRegister, FieldErrors, UseFormWatch, Control } from 'react-hook-form';
import { Controller } from 'react-hook-form';
import type { BotConfigFormValues } from '../../model/validation';
import { FormField, Input, Textarea, Switch, Badge, Button } from '@/shared/ui';
import { CharCounter } from '../CharCounter';
import { X, Plus } from 'lucide-react';

interface HandoffSectionProps {
  register: UseFormRegister<BotConfigFormValues>;
  errors: FieldErrors<BotConfigFormValues>;
  watch: UseFormWatch<BotConfigFormValues>;
  control: Control<BotConfigFormValues>;
  readOnly?: boolean;
}

export const HandoffSection: React.FC<HandoffSectionProps> = ({
  register,
  errors,
  watch,
  control,
  readOnly = false,
}) => {
  const handoffMessage = watch('handoffMessage') || '';
  const handoffTriggers = watch('handoffTriggers') || [];
  const [newKeyword, setNewKeyword] = useState('');

  const handleAddTrigger = (setValue: any) => {
    const kw = newKeyword.trim().toLowerCase();
    if (kw && !handoffTriggers.includes(kw)) {
      setValue('handoffTriggers', [...handoffTriggers, kw], { shouldDirty: true });
      setNewKeyword('');
    }
  };

  const handleRemoveTrigger = (index: number, setValue: any) => {
    const updated = handoffTriggers.filter((_, i) => i !== index);
    setValue('handoffTriggers', updated, { shouldDirty: true });
  };

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-base font-bold text-[var(--color-text)]">Traspaso a Humano (Handoff)</h3>
        <p className="text-xs text-[var(--color-text-muted)]">Define cuándo y cómo el bot transfiere la atención a un asesor de ventas real.</p>
      </div>

      <div className="p-4 bg-indigo-50/60 rounded-2xl border border-indigo-100 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h4 className="text-sm font-bold text-indigo-950">Traspaso Automático Activado</h4>
            <p className="text-xs text-indigo-700">Permite que el bot detecte intención de hablar con un asesor o fallos de comprensión.</p>
          </div>
          <Controller
            name="autoHandoffEnabled"
            control={control}
            render={({ field }) => (
              <Switch
                checked={field.value}
                onChange={field.onChange}
                disabled={readOnly}
                aria-label="Activar traspaso automático"
              />
            )}
          />
        </div>

        <FormField
          label="Límite de Mensajes Sin Entender (Reintentos)"
          error={errors.maxUnansweredMessages?.message}
          hint="Número de fallos seguidos del bot antes de transferir automáticamente a la cola de asesores"
        >
          <Input
            type="number"
            {...register('maxUnansweredMessages', { valueAsNumber: true })}
            disabled={readOnly}
            min={1}
            max={10}
            className="w-32"
          />
        </FormField>
      </div>

      <Controller
        name="handoffTriggers"
        control={control}
        render={({ field: { onChange } }) => (
          <div>
            <FormField
              label="Palabras Clave Disparadoras (Triggers)"
              error={errors.handoffTriggers?.message}
              hint="Si el cliente escribe alguna de estas palabras, se activará el traspaso inmediato"
            >
              <div className="space-y-2">
                {!readOnly && (
                  <div className="flex gap-2">
                    <Input
                      value={newKeyword}
                      onChange={(e) => setNewKeyword(e.target.value)}
                      placeholder="Ej: hablar con humano, reclamo, asesor..."
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddTrigger(onChange);
                        }
                      }}
                      className="text-xs"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleAddTrigger(onChange)}
                      className="text-xs gap-1 shrink-0"
                    >
                      <Plus size={14} />
                      <span>Agregar</span>
                    </Button>
                  </div>
                )}

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {handoffTriggers.map((keyword, index) => (
                    <Badge
                      key={`${keyword}_${index}`}
                      variant="info"
                      className="text-xs py-1 px-2.5 flex items-center gap-1.5 bg-indigo-100 text-indigo-900 border border-indigo-200"
                    >
                      <span>{keyword}</span>
                      {!readOnly && (
                        <button
                          type="button"
                          onClick={() => handleRemoveTrigger(index, onChange)}
                          className="hover:text-red-700"
                          aria-label={`Eliminar palabra clave ${keyword}`}
                        >
                          <X size={13} />
                        </button>
                      )}
                    </Badge>
                  ))}
                </div>
              </div>
            </FormField>
          </div>
        )}
      />

      <div>
        <FormField
          label="Mensaje de Notificación al Traspasar"
          error={errors.handoffMessage?.message}
          hint="Mensaje enviado al cliente justo antes de asignarlo a la cola de espera"
        >
          <Textarea
            {...register('handoffMessage')}
            rows={2}
            disabled={readOnly}
            placeholder="Un asesor humano continuará con tu atención..."
          />
        </FormField>
        <div className="mt-1">
          <CharCounter current={handoffMessage.length} max={300} />
        </div>
      </div>
    </div>
  );
};
