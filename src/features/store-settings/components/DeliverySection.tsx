import React, { useState, useEffect } from 'react';
import { Truck, Plus, Trash2, MapPin } from 'lucide-react';
import { FormField, Input, Button, Switch } from '@/shared/ui';
import { formatCurrencyCOP } from '@/shared/i18n';
import { CoverageModal } from './CoverageModal';
import type { StoreDeliverySettings, DeliveryMethod } from '../api/types';

interface DeliverySectionProps {
  initialData: StoreDeliverySettings;
  version: number;
  isReadOnly: boolean;
  isSaving: boolean;
  onSave: (data: StoreDeliverySettings) => void;
  onDirtyChange: (isDirty: boolean) => void;
}

export const DeliverySection: React.FC<DeliverySectionProps> = ({
  initialData,
  isReadOnly,
  isSaving,
  onSave,
  onDirtyChange,
}) => {
  const [methods, setMethods] = useState<DeliveryMethod[]>(initialData.methods || []);
  const [activeCoverageMethodId, setActiveCoverageMethodId] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);

  useEffect(() => {
    setMethods(initialData.methods || []);
    setIsDirty(false);
  }, [initialData]);

  const updateMethod = (id: string, updates: Partial<DeliveryMethod>) => {
    setMethods((prev) =>
      prev.map((m) => (m.id === id ? { ...m, ...updates } : m))
    );
    setIsDirty(true);
    onDirtyChange(true);
  };

  const addMethod = () => {
    const newMethod: DeliveryMethod = {
      id: `del_${Date.now()}`,
      name: 'Nuevo Método de Envío',
      costCop: 1200000, // $12.000 COP in cents
      deliveryTimeDays: '2 a 3 días hábiles',
      enabled: true,
      coverageDepartments: ['11'], // Bogotá D.C. by default
      coverageMunicipalities: ['11001'],
    };
    setMethods((prev) => [...prev, newMethod]);
    setIsDirty(true);
    onDirtyChange(true);
  };

  const removeMethod = (id: string) => {
    setMethods((prev) => prev.filter((m) => m.id !== id));
    setIsDirty(true);
    onDirtyChange(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({ methods });
    setIsDirty(false);
  };

  const activeMethod = methods.find((m) => m.id === activeCoverageMethodId);

  return (
    <form onSubmit={handleSave} className="space-y-6" noValidate aria-label="Métodos de entrega y despacho">
      <div className="border-b border-[var(--color-border)] pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-[var(--color-text)] flex items-center gap-2">
            <Truck className="w-5 h-5 text-[var(--color-primary)]" aria-hidden="true" />
            Métodos y Plazos de Entrega
          </h3>
          <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
            Configura tarifas de envío en pesos colombianos (COP), plazos en días hábiles y zonas de cobertura DIVIPOLA.
          </p>
        </div>

        {!isReadOnly && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addMethod}
            className="flex items-center gap-1.5 text-xs self-start sm:self-auto"
            aria-label="Agregar nuevo método de entrega"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Agregar Método</span>
          </Button>
        )}
      </div>

      {methods.length === 0 ? (
        <div className="p-8 text-center border-2 border-dashed border-[var(--color-border)] rounded-2xl space-y-2">
          <Truck className="w-8 h-8 mx-auto text-gray-400" aria-hidden="true" />
          <h4 className="text-sm font-bold text-[var(--color-text)]">No hay métodos de entrega configurados</h4>
          <p className="text-xs text-[var(--color-text-muted)] max-w-sm mx-auto">
            Para publicar tu tienda, debes configurar al menos un método de envío (ej: Envío Nacional o Domicilio local).
          </p>
          {!isReadOnly && (
            <div className="pt-2">
              <Button type="button" variant="primary" size="sm" onClick={addMethod}>
                Crear primer método
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {methods.map((method) => {
            // Convert cents to whole COP for input
            const wholeCop = Math.round(method.costCop / 100);

            return (
              <div
                key={method.id}
                className="p-4 bg-[var(--color-surface-subtle)] border border-[var(--color-border)] rounded-2xl space-y-4 shadow-2xs"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--color-border)] pb-3">
                  <div className="flex items-center gap-3">
                    <Switch
                      checked={method.enabled}
                      onChange={(e) => updateMethod(method.id, { enabled: e.target.checked })}
                      disabled={isReadOnly}
                      aria-label={`Activar método ${method.name}`}
                    />
                    <div>
                      <h4 className="text-sm font-bold text-[var(--color-text)]">{method.name}</h4>
                      <span className="text-[11px] text-[var(--color-text-muted)] font-mono">
                        Tarifa: {formatCurrencyCOP(method.costCop / 100)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setActiveCoverageMethodId(method.id)}
                      className="text-xs flex items-center gap-1.5"
                      aria-label={`Editar cobertura DIVIPOLA para ${method.name}`}
                    >
                      <MapPin className="w-3.5 h-3.5 text-[var(--color-primary)]" aria-hidden="true" />
                      <span>
                        Cobertura ({method.coverageDepartments.length} depts, {method.coverageMunicipalities.length} munis)
                      </span>
                    </Button>

                    {!isReadOnly && methods.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeMethod(method.id)}
                        className="p-1.5 text-gray-400 hover:text-red-600 rounded-lg transition-colors"
                        aria-label={`Eliminar método ${method.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <FormField label="Nombre del Método" required hint="Visible para el comprador en el checkout">
                    <Input
                      value={method.name}
                      disabled={isReadOnly}
                      onChange={(e) => updateMethod(method.id, { name: e.target.value })}
                      placeholder="Ej: Envío Nacional Certificado"
                    />
                  </FormField>

                  <FormField label="Costo en COP ($)" required hint="Monto exacto cobrado por envío (IVA incl.)">
                    <Input
                      type="number"
                      min={0}
                      step={500}
                      value={wholeCop}
                      disabled={isReadOnly}
                      onChange={(e) => {
                        const parsed = parseFloat(e.target.value) || 0;
                        updateMethod(method.id, { costCop: Math.round(parsed * 100) });
                      }}
                      placeholder="15000"
                    />
                  </FormField>

                  <FormField label="Plazo Estimado" required hint="Días hábiles de entrega garantizados">
                    <Input
                      value={method.deliveryTimeDays}
                      disabled={isReadOnly}
                      onChange={(e) => updateMethod(method.id, { deliveryTimeDays: e.target.value })}
                      placeholder="Ej: 2 a 4 días hábiles"
                    />
                  </FormField>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Coverage Modal */}
      {activeMethod && (
        <CoverageModal
          isOpen={!!activeCoverageMethodId}
          onClose={() => setActiveCoverageMethodId(null)}
          selectedDepartments={activeMethod.coverageDepartments}
          selectedMunicipalities={activeMethod.coverageMunicipalities}
          onConfirm={(depts, munis) => {
            updateMethod(activeMethod.id, {
              coverageDepartments: depts,
              coverageMunicipalities: munis,
            });
          }}
        />
      )}

      {!isReadOnly && (
        <div className="pt-2 flex justify-end">
          <Button
            type="submit"
            variant="primary"
            isLoading={isSaving}
            disabled={!isDirty}
            aria-label="Guardar métodos de entrega"
          >
            Guardar cambios
          </Button>
        </div>
      )}
    </form>
  );
};
