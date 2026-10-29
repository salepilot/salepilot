import React, { useState, useEffect } from 'react';
import { CreditCard, AlertCircle, ArrowUpRight } from 'lucide-react';
import { FormField, Input, Button, Switch, SmartLink } from '@/shared/ui';
import type { StorePaymentsSettings, PaymentMethodConfig } from '../api/types';

interface PaymentsSectionProps {
  initialData: StorePaymentsSettings;
  version: number;
  isReadOnly: boolean;
  isSaving: boolean;
  onSave: (data: StorePaymentsSettings) => void;
  onDirtyChange: (isDirty: boolean) => void;
}

export const PaymentsSection: React.FC<PaymentsSectionProps> = ({
  initialData,
  isReadOnly,
  isSaving,
  onSave,
  onDirtyChange,
}) => {
  const [methods, setMethods] = useState<PaymentMethodConfig[]>(initialData.methods || []);
  const [isDirty, setIsDirty] = useState(false);

  useEffect(() => {
    setMethods(initialData.methods || []);
    setIsDirty(false);
  }, [initialData]);

  const updateMethod = (id: string, updates: Partial<PaymentMethodConfig>) => {
    setMethods((prev) =>
      prev.map((m) => (m.id === id ? { ...m, ...updates } : m))
    );
    setIsDirty(true);
    onDirtyChange(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      methods,
      hasConnectedGateways: initialData.hasConnectedGateways,
    });
    setIsDirty(false);
  };

  return (
    <form onSubmit={handleSave} className="space-y-6" noValidate aria-label="Métodos de pago">
      <div className="border-b border-[var(--color-border)] pb-3">
        <h3 className="text-base font-bold text-[var(--color-text)] flex items-center gap-2">
          <CreditCard className="w-5 h-5 text-[var(--color-primary)]" aria-hidden="true" />
          Métodos de Pago Habilitados
        </h3>
        <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
          Configura los métodos de cobro disponibles en tu tienda virtual (pasarela de pagos en línea o contra entrega).
        </p>
      </div>

      {/* Gateway status callout */}
      {!initialData.hasConnectedGateways ? (
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 flex items-start justify-between gap-3 text-xs text-amber-900 dark:text-amber-200">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h4 className="font-bold">No hay pasarelas de pago conectadas</h4>
              <p className="mt-0.5 text-amber-800 dark:text-amber-300">
                Para recibir pagos electrónicos con PSE, tarjetas de crédito o billeteras, conecta una pasarela (ej: Wompi o Bold) en la sección de integraciones.
              </p>
            </div>
          </div>

          <SmartLink
            to="/settings"
            className="inline-flex items-center gap-1 font-bold text-[var(--color-primary)] hover:underline shrink-0 text-xs"
          >
            <span>Ir a Canales e Integraciones</span>
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </SmartLink>
        </div>
      ) : (
        <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 rounded-xl text-xs text-emerald-900 dark:text-emerald-200 font-medium">
          Pasarela Wompi / PSE activa y sincronizada correctamente para pagos en línea.
        </div>
      )}

      {/* Payment methods list */}
      <div className="space-y-3">
        {methods.map((method) => (
          <div
            key={method.id}
            className="p-4 bg-[var(--color-surface-subtle)] border border-[var(--color-border)] rounded-2xl space-y-3 shadow-2xs"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Switch
                  checked={method.enabled}
                  onChange={(e) => updateMethod(method.id, { enabled: e.target.checked })}
                  disabled={isReadOnly}
                  aria-label={`Activar método ${method.name}`}
                />
                <div>
                  <h4 className="text-sm font-bold text-[var(--color-text)]">{method.name}</h4>
                  <span className="text-[11px] text-[var(--color-text-muted)] capitalize">
                    Tipo: {method.type.replace('_', ' ')}
                  </span>
                </div>
              </div>
            </div>

            <FormField
              label="Instrucciones para el Comprador (Opcional)"
              hint="Texto explicativo mostrado al seleccionar este método en el checkout"
            >
              <Input
                value={method.instructions || ''}
                disabled={isReadOnly}
                onChange={(e) => updateMethod(method.id, { instructions: e.target.value })}
                placeholder="Ej: Ten el valor exacto en efectivo al momento de la entrega"
              />
            </FormField>
          </div>
        ))}
      </div>

      {!isReadOnly && (
        <div className="pt-2 flex justify-end">
          <Button
            type="submit"
            variant="primary"
            isLoading={isSaving}
            disabled={!isDirty}
            aria-label="Guardar métodos de pago"
          >
            Guardar cambios
          </Button>
        </div>
      )}
    </form>
  );
};
