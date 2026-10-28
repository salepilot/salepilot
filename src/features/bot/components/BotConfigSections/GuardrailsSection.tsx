import React, { useState } from 'react';
import type { UseFormRegister, FieldErrors, UseFormWatch, Control } from 'react-hook-form';
import { Controller } from 'react-hook-form';
import type { BotConfigFormValues } from '../../model/validation';
import { FormField, Input, Badge, Button } from '@/shared/ui';
import { Shield, Plus, X, Percent } from 'lucide-react';

interface GuardrailsSectionProps {
  register: UseFormRegister<BotConfigFormValues>;
  errors: FieldErrors<BotConfigFormValues>;
  watch: UseFormWatch<BotConfigFormValues>;
  control: Control<BotConfigFormValues>;
  readOnly?: boolean;
}

export const GuardrailsSection: React.FC<GuardrailsSectionProps> = ({
  register,
  errors,
  watch,
  control,
  readOnly = false,
}) => {
  const forbiddenTopics = watch('forbiddenTopics') || [];
  const maxDiscountPercentage = watch('maxDiscountPercentage') ?? 15;
  const [newTopic, setNewTopic] = useState('');

  const handleAddTopic = (onChange: any) => {
    const topic = newTopic.trim().toLowerCase();
    if (topic && !forbiddenTopics.includes(topic)) {
      onChange([...forbiddenTopics, topic]);
      setNewTopic('');
    }
  };

  const handleRemoveTopic = (index: number, onChange: any) => {
    onChange(forbiddenTopics.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-base font-bold text-[var(--color-text)] flex items-center gap-2">
          <Shield size={18} className="text-[var(--color-danger)]" />
          <span>Límites y Seguridad (Guardrails)</span>
        </h3>
        <p className="text-xs text-[var(--color-text-muted)]">Establece restricciones estrictas para evitar ofertas no autorizadas o temas sensibles.</p>
      </div>

      <div className="p-4 bg-[var(--color-danger-bg)]/50 rounded-2xl border border-red-100 space-y-4">
        <FormField
          label="Descuento Máximo Permitido (%)"
          error={errors.maxDiscountPercentage?.message}
          hint="Porcentaje límite de rebaja que el bot puede ofrecer durante negociaciones automatizadas"
        >
          <div className="flex items-center gap-3">
            <div className="relative w-36">
              <Input
                type="number"
                {...register('maxDiscountPercentage', { valueAsNumber: true })}
                disabled={readOnly}
                min={0}
                max={100}
                className="pr-8"
              />
              <Percent size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-text-subtle)]" />
            </div>
            <span className="text-xs font-semibold text-red-900">
              {maxDiscountPercentage}% máx
            </span>
          </div>
        </FormField>
      </div>

      <Controller
        name="forbiddenTopics"
        control={control}
        render={({ field: { onChange } }) => (
          <div>
            <FormField
              label="Temas Prohibidos"
              error={errors.forbiddenTopics?.message}
              hint="Palabras o temas sobre los cuales el bot responderá declinando amablemente la conversación"
            >
              <div className="space-y-2">
                {!readOnly && (
                  <div className="flex gap-2">
                    <Input
                      value={newTopic}
                      onChange={(e) => setNewTopic(e.target.value)}
                      placeholder="Ej: política, criptomonedas, préstamos..."
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddTopic(onChange);
                        }
                      }}
                      className="text-xs"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleAddTopic(onChange)}
                      className="text-xs gap-1 shrink-0"
                    >
                      <Plus size={14} />
                      <span>Agregar Tema</span>
                    </Button>
                  </div>
                )}

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {forbiddenTopics.map((topic, index) => (
                    <Badge
                      key={`${topic}_${index}`}
                      variant="danger"
                      className="text-xs py-1 px-2.5 flex items-center gap-1.5 bg-[var(--color-danger-bg)] text-red-900 border border-red-200"
                    >
                      <span>{topic}</span>
                      {!readOnly && (
                        <button
                          type="button"
                          onClick={() => handleRemoveTopic(index, onChange)}
                          className="hover:text-red-950"
                          aria-label={`Eliminar tema prohibido ${topic}`}
                        >
                          <X size={13} />
                        </button>
                      )}
                    </Badge>
                  ))}
                  {forbiddenTopics.length === 0 && (
                    <p className="text-xs text-[var(--color-text-subtle)] italic">Sin temas prohibidos configurados.</p>
                  )}
                </div>
              </div>
            </FormField>
          </div>
        )}
      />
    </div>
  );
};
