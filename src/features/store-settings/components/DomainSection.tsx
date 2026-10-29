import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Globe, RefreshCw, CheckCircle2, Clock, AlertTriangle } from 'lucide-react';
import { FormField, Input, Button, Badge } from '@/shared/ui';
import { storeDomainSchema } from '../model/validation';
import type { StoreDomainSettings } from '../api/types';

interface DomainSectionProps {
  initialData: StoreDomainSettings;
  version: number;
  isReadOnly: boolean;
  isSaving: boolean;
  isVerifying: boolean;
  onSave: (data: StoreDomainSettings) => void;
  onVerifyDomain: () => void;
  onDirtyChange: (isDirty: boolean) => void;
}

type DomainFormData = z.infer<typeof storeDomainSchema>;

export const DomainSection: React.FC<DomainSectionProps> = ({
  initialData,
  isReadOnly,
  isSaving,
  isVerifying,
  onSave,
  onVerifyDomain,
  onDirtyChange,
}) => {
  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isDirty },
  } = useForm<DomainFormData>({
    resolver: zodResolver(storeDomainSchema),
    defaultValues: {
      subdomain: initialData.subdomain,
      customDomain: initialData.customDomain,
    },
  });

  const subdomainValue = watch('subdomain') || 'mitienda';
  const customDomainValue = watch('customDomain');

  useEffect(() => {
    reset({
      subdomain: initialData.subdomain,
      customDomain: initialData.customDomain,
    });
  }, [initialData, reset]);

  useEffect(() => {
    onDirtyChange(isDirty);
  }, [isDirty, onDirtyChange]);

  const onSubmit = (data: DomainFormData) => {
    onSave({
      ...initialData,
      subdomain: data.subdomain,
      customDomain: data.customDomain || undefined,
    });
  };

  const getDnsStatusBadge = (status: 'pending_dns' | 'verified' | 'failed') => {
    switch (status) {
      case 'verified':
        return (
          <Badge variant="success" className="flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" />
            <span>Verificado</span>
          </Badge>
        );
      case 'failed':
        return (
          <Badge variant="danger" className="flex items-center gap-1">
            <AlertTriangle className="w-3 h-3" />
            <span>Error DNS</span>
          </Badge>
        );
      case 'pending_dns':
      default:
        return (
          <Badge variant="warning" className="flex items-center gap-1">
            <Clock className="w-3 h-3" />
            <span>Pendiente DNS</span>
          </Badge>
        );
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate aria-label="Dominios y enlaces web">
      <div className="border-b border-[var(--color-border)] pb-3">
        <h3 className="text-base font-bold text-[var(--color-text)] flex items-center gap-2">
          <Globe className="w-5 h-5 text-[var(--color-primary)]" aria-hidden="true" />
          Dominios y Enlaces de la Tienda
        </h3>
        <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
          Configura tu subdominio gratuito incluido en SalePilot y conecta tu propio dominio con certificados SSL automáticos.
        </p>
      </div>

      {/* Subdomain configuration */}
      <div className="p-4 bg-[var(--color-surface-subtle)] border border-[var(--color-border)] rounded-2xl space-y-3">
        <h4 className="text-xs font-bold text-[var(--color-text)] uppercase tracking-wider">
          1. Subdominio Gratuito SalePilot
        </h4>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-8">
            <FormField
              label="Nombre del Subdominio"
              error={errors.subdomain?.message}
              required
              hint="Solo letras minúsculas, números y guiones"
            >
              <div className="flex items-center">
                <Input
                  {...register('subdomain')}
                  disabled={isReadOnly}
                  placeholder="mimarca"
                  className="rounded-r-none font-mono text-xs"
                />
                <span className="px-3 py-2 bg-gray-100 dark:bg-gray-800 text-gray-500 border border-l-0 border-[var(--color-border)] rounded-r-xl text-xs font-mono shrink-0">
                  .salepilot.ai
                </span>
              </div>
            </FormField>
          </div>

          <div className="sm:col-span-4 pb-1">
            <p className="text-[11px] text-[var(--color-text-muted)]">
              Enlace directo:{' '}
              <span className="font-bold font-mono text-[var(--color-primary)] break-all">
                https://{subdomainValue}.salepilot.ai
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* Custom domain configuration */}
      <div className="p-4 bg-[var(--color-surface-subtle)] border border-[var(--color-border)] rounded-2xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h4 className="text-xs font-bold text-[var(--color-text)] uppercase tracking-wider">
              2. Dominio Propio Personalizado (Opcional)
            </h4>
            <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
              Utiliza tu propia dirección web (ej: tienda.com o tienda.mitienda.co)
            </p>
          </div>
          {customDomainValue && (
            <div>{getDnsStatusBadge(initialData.customDomainStatus)}</div>
          )}
        </div>

        <FormField
          label="Dominio o Subdominio Propio"
          error={errors.customDomain?.message}
          hint="Ingresa tu dominio sin http:// ni diagonales (ej: tienda.misitio.co)"
        >
          <Input
            {...register('customDomain')}
            disabled={isReadOnly}
            placeholder="tienda.misitio.co"
            className="font-mono text-xs"
          />
        </FormField>

        {/* DNS Configuration instructions */}
        <div className="mt-4 pt-3 border-t border-[var(--color-border)] space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[var(--color-text)]">
              Registros DNS requeridos para tu dominio propio (GoDaddy, Cloudflare, etc.)
            </span>

            {!isReadOnly && customDomainValue && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onVerifyDomain}
                isLoading={isVerifying}
                className="text-xs flex items-center gap-1.5"
                aria-label="Verificar registros DNS"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Verificar DNS</span>
              </Button>
            )}
          </div>

          <div className="overflow-x-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
            <table className="w-full text-xs text-left">
              <thead className="bg-[var(--color-surface-subtle)] border-b border-[var(--color-border)] text-[var(--color-text-muted)] font-bold">
                <tr>
                  <th className="p-2.5">Tipo</th>
                  <th className="p-2.5">Nombre / Host</th>
                  <th className="p-2.5">Valor / Destino</th>
                  <th className="p-2.5 text-right">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {initialData.dnsRecords.map((record, idx) => (
                  <tr key={idx} className="hover:bg-[var(--color-surface-hover)]">
                    <td className="p-2.5 font-bold font-mono">{record.type}</td>
                    <td className="p-2.5 font-mono">{record.name}</td>
                    <td className="p-2.5 font-mono text-[var(--color-text-muted)]">{record.value}</td>
                    <td className="p-2.5 text-right font-medium">
                      {record.status === 'verified' ? (
                        <span className="text-emerald-600 dark:text-emerald-400 font-bold">Conectado</span>
                      ) : (
                        <span className="text-amber-600 font-bold">Pendiente</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {!isReadOnly && (
        <div className="pt-2 flex justify-end">
          <Button
            type="submit"
            variant="primary"
            isLoading={isSaving}
            disabled={!isDirty}
            aria-label="Guardar configuración de dominio"
          >
            Guardar cambios
          </Button>
        </div>
      )}
    </form>
  );
};
