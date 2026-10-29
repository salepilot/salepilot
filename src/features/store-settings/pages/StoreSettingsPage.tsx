import React, { useState, useRef, useEffect } from 'react';
import {
  Store,
  FileText,
  ShieldCheck,
  Palette,
  Globe,
  Truck,
  CreditCard,
  Sparkles,
  ShieldX,
} from 'lucide-react';
import { Card, Skeleton, ErrorState, useToast } from '@/shared/ui';
import { useAuth } from '@/features/auth';
import { analytics } from '@/shared/analytics';
import {
  useStoreSettings,
  useStoreReadiness,
  useSaveStoreSection,
  usePublishStore,
  useUnpublishStore,
  useVerifyDomain,
  VersionConflictError,
  PublishValidationError,
} from '../api/useStoreSettings';
import { StoreStatusCard } from '../components/StoreStatusCard';
import { ReadinessChecklist } from '../components/ReadinessChecklist';
import { ProfileSection } from '../components/ProfileSection';
import { LegalSection } from '../components/LegalSection';
import { PoliciesSection } from '../components/PoliciesSection';
import { ThemeSection } from '../components/ThemeSection';
import { DomainSection } from '../components/DomainSection';
import { DeliverySection } from '../components/DeliverySection';
import { PaymentsSection } from '../components/PaymentsSection';
import { AssistantSection } from '../components/AssistantSection';
import { PublishDialog } from '../components/PublishDialog';
import { UnpublishDialog } from '../components/UnpublishDialog';
import { ConflictDialog } from '../components/ConflictDialog';
import { UnsavedChangesGuard } from '../components/UnsavedChangesGuard';
import type {
  StoreProfileSettings,
  StoreLegalSettings,
  StorePoliciesSettings,
  StoreThemeSettings,
  StoreDomainSettings,
  StoreDeliverySettings,
  StorePaymentsSettings,
  StoreAssistantSettings,
} from '../api/types';

interface SectionNavItem {
  id: string;
  name: string;
  icon: React.ElementType;
}

const SECTIONS: SectionNavItem[] = [
  { id: 'profile', name: 'Perfil Comercial', icon: Store },
  { id: 'legal', name: 'Datos Legales', icon: FileText },
  { id: 'policies', name: 'Políticas y Garantías', icon: ShieldCheck },
  { id: 'theme', name: 'Tema y Marca', icon: Palette },
  { id: 'domain', name: 'Dominios y DNS', icon: Globe },
  { id: 'delivery', name: 'Métodos de Entrega', icon: Truck },
  { id: 'payments', name: 'Métodos de Pago', icon: CreditCard },
  { id: 'assistant', name: 'Asistente de Tienda', icon: Sparkles },
];

export const StoreSettingsPage: React.FC = () => {
  const { user } = useAuth();
  const { showSuccess, showError, showInfo } = useToast();
  const showToast = (msg: string, type: 'success' | 'error' | 'info' = 'info') => {
    if (type === 'success') showSuccess(msg);
    else if (type === 'error') showError(msg);
    else showInfo(msg);
  };

  const userRole = user?.role || 'viewer';
  const isAgent = userRole === 'agent';
  const isReadOnly = userRole === 'viewer';

  const [activeSection, setActiveSection] = useState<string>('profile');
  const [isSectionDirty, setIsSectionDirty] = useState(false);

  // Modals & Dialogs state
  const [isPublishDialogOpen, setIsPublishDialogOpen] = useState(false);
  const [isUnpublishDialogOpen, setIsUnpublishDialogOpen] = useState(false);
  const [isConflictDialogOpen, setIsConflictDialogOpen] = useState(false);
  const [publishErrors, setPublishErrors] = useState<
    Array<{ id: string; title: string; sectionKey: string }> | null
  >(null);

  const mainHeadingRef = useRef<HTMLHeadingElement>(null);

  // Focus h1 on route change for accessibility
  useEffect(() => {
    if (mainHeadingRef.current) {
      mainHeadingRef.current.focus();
    }
  }, []);

  // API Queries
  const {
    data: storeSettings,
    isLoading: isLoadingSettings,
    isError: isErrorSettings,
    error: settingsError,
    refetch: refetchSettings,
  } = useStoreSettings();

  const {
    data: readiness,
    isLoading: isLoadingReadiness,
    refetch: refetchReadiness,
  } = useStoreReadiness();

  // API Mutations
  const saveSectionMutation = useSaveStoreSection(activeSection);
  const publishMutation = usePublishStore();
  const unpublishMutation = useUnpublishStore();
  const verifyDomainMutation = useVerifyDomain();

  // If role is agent, show forbidden 403 state
  if (isAgent) {
    return (
      <div className="max-w-2xl mx-auto p-8 my-12 text-center bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl shadow-xs space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-red-100 dark:bg-red-950/40 text-red-600 flex items-center justify-center mx-auto">
          <ShieldX className="w-8 h-8" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-bold text-[var(--color-text)]">Acceso no autorizado (403)</h1>
        <p className="text-sm text-[var(--color-text-muted)] max-w-md mx-auto">
          {`Tu rol de Agente (${userRole}) no tiene permisos para configurar ni publicar la tienda virtual. Consulta con un administrador o propietario de la cuenta.`}
        </p>
      </div>
    );
  }

  // Loading Skeleton State
  if (isLoadingSettings || isLoadingReadiness || !storeSettings) {
    return (
      <div className="space-y-6 max-w-6xl mx-auto p-4 animate-pulse" aria-busy="true" aria-label="Cargando configuración de tienda">
        <Skeleton className="h-28 w-full rounded-2xl" />
        <Skeleton className="h-36 w-full rounded-2xl" />
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          <Skeleton className="md:col-span-3 h-72 rounded-2xl" />
          <Skeleton className="md:col-span-9 h-96 rounded-2xl" />
        </div>
      </div>
    );
  }

  // Error State with Retry
  if (isErrorSettings) {
    return (
      <div className="max-w-3xl mx-auto p-4">
        <ErrorState
          title="Error al cargar la configuración de la tienda"
          description={settingsError?.message || 'No fue posible sincronizar los datos de la tienda con el servidor.'}
          onRetry={() => {
            refetchSettings();
            refetchReadiness();
          }}
        />
      </div>
    );
  }

  const handleSaveSection = async (data: unknown) => {
    try {
      await saveSectionMutation.mutateAsync({
        version: storeSettings.version,
        data,
      });
      setIsSectionDirty(false);
      showToast('Configuración guardada correctamente', 'success');
      refetchReadiness();
    } catch (err: unknown) {
      if (err instanceof VersionConflictError) {
        setIsConflictDialogOpen(true);
      } else {
        showToast((err as Error).message || 'Error al guardar la sección', 'error');
      }
    }
  };

  const handlePublish = async () => {
    try {
      await publishMutation.mutateAsync();
      setIsPublishDialogOpen(false);
      setPublishErrors(null);
      analytics.track('store_published', { status: 'published' });
      showToast('¡Tu tienda virtual ha sido publicada exitosamente!', 'success');
      refetchSettings();
      refetchReadiness();
    } catch (err: unknown) {
      if (err instanceof PublishValidationError) {
        setPublishErrors(err.missingRequirements);
      } else {
        showToast((err as Error).message || 'Error al publicar la tienda', 'error');
      }
    }
  };

  const handleUnpublish = async () => {
    try {
      await unpublishMutation.mutateAsync();
      setIsUnpublishDialogOpen(false);
      analytics.track('store_unpublished', { status: 'draft' });
      showToast('La tienda ha sido despublicada y está en modo borrador.', 'info');
      refetchSettings();
      refetchReadiness();
    } catch (err: unknown) {
      showToast((err as Error).message || 'Error al despublicar la tienda', 'error');
    }
  };

  const handleVerifyDomain = async () => {
    try {
      await verifyDomainMutation.mutateAsync();
      showToast('Registros DNS verificados con éxito.', 'success');
      refetchSettings();
    } catch (err: unknown) {
      showToast((err as Error).message || 'Error al verificar registros DNS', 'error');
    }
  };

  const handleSelectSectionFromChecklist = (sectionKey: string) => {
    const mapping: Record<string, string> = {
      legal: 'legal',
      policies: 'policies',
      delivery: 'delivery',
      payments: 'payments',
      catalog: 'profile',
    };
    const target = mapping[sectionKey] || 'profile';
    setActiveSection(target);
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-16">
      {/* Page Title for Accessibility */}
      <div className="sr-only">
        <h1 ref={mainHeadingRef} tabIndex={-1}>
          Configuración y Publicación de la Tienda
        </h1>
      </div>

      {/* 1. Store Status Card */}
      <StoreStatusCard
        status={storeSettings.status}
        businessName={storeSettings.profile.businessName}
        subdomain={storeSettings.domain.subdomain}
        customDomain={storeSettings.domain.customDomain}
        customDomainStatus={storeSettings.domain.customDomainStatus}
        suspensionReason={storeSettings.suspensionReason}
        isReadyToPublish={readiness?.isReady ?? false}
        isReadOnly={isReadOnly}
        onOpenPublishDialog={() => {
          setPublishErrors(null);
          setIsPublishDialogOpen(true);
        }}
        onOpenUnpublishDialog={() => setIsUnpublishDialogOpen(true)}
      />

      {/* 2. Readiness Checklist */}
      {readiness && (
        <ReadinessChecklist
          readiness={readiness}
          onSelectSection={handleSelectSectionFromChecklist}
        />
      )}

      {/* 3. Main Sections Layout */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
        {/* Navigation Tabs (Vertical in desktop, scrollable horizontal in mobile) */}
        <aside
          aria-label="Navegación de secciones de tienda"
          className="md:col-span-4 lg:col-span-3 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-2 shadow-xs"
        >
          <div role="tablist" aria-label="Secciones de configuración" className="flex md:flex-col overflow-x-auto md:overflow-visible gap-1 pb-1 md:pb-0 scrollbar-none">
            {SECTIONS.map((sec) => {
              const Icon = sec.icon;
              const isActive = activeSection === sec.id;

              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => {
                    setActiveSection(sec.id);
                  }}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 md:w-full text-left ${
                    isActive
                      ? 'bg-[var(--color-primary-light)] text-[var(--color-primary)] shadow-2xs'
                      : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-hover)]'
                  }`}
                  aria-selected={isActive}
                  role="tab"
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{sec.name}</span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Section Form Content */}
        <div
          className="md:col-span-8 lg:col-span-9 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-4 sm:p-6 shadow-xs"
        >
          {activeSection === 'profile' && (
            <ProfileSection
              initialData={storeSettings.profile}
              version={storeSettings.version}
              isReadOnly={isReadOnly}
              isSaving={saveSectionMutation.isPending}
              onSave={(data: StoreProfileSettings) => handleSaveSection(data)}
              onDirtyChange={setIsSectionDirty}
            />
          )}

          {activeSection === 'legal' && (
            <LegalSection
              initialData={storeSettings.legalData}
              version={storeSettings.version}
              isReadOnly={isReadOnly}
              isSaving={saveSectionMutation.isPending}
              onSave={(data: StoreLegalSettings) => handleSaveSection(data)}
              onDirtyChange={setIsSectionDirty}
            />
          )}

          {activeSection === 'policies' && (
            <PoliciesSection
              initialData={storeSettings.policies}
              version={storeSettings.version}
              isReadOnly={isReadOnly}
              isSaving={saveSectionMutation.isPending}
              onSave={(data: StorePoliciesSettings) => handleSaveSection(data)}
              onDirtyChange={setIsSectionDirty}
            />
          )}

          {activeSection === 'theme' && (
            <ThemeSection
              initialData={storeSettings.theme}
              businessName={storeSettings.profile.businessName}
              version={storeSettings.version}
              isReadOnly={isReadOnly}
              isSaving={saveSectionMutation.isPending}
              onSave={(data: StoreThemeSettings) => handleSaveSection(data)}
              onDirtyChange={setIsSectionDirty}
            />
          )}

          {activeSection === 'domain' && (
            <DomainSection
              initialData={storeSettings.domain}
              version={storeSettings.version}
              isReadOnly={isReadOnly}
              isSaving={saveSectionMutation.isPending}
              isVerifying={verifyDomainMutation.isPending}
              onSave={(data: StoreDomainSettings) => handleSaveSection(data)}
              onVerifyDomain={handleVerifyDomain}
              onDirtyChange={setIsSectionDirty}
            />
          )}

          {activeSection === 'delivery' && (
            <DeliverySection
              initialData={storeSettings.delivery}
              version={storeSettings.version}
              isReadOnly={isReadOnly}
              isSaving={saveSectionMutation.isPending}
              onSave={(data: StoreDeliverySettings) => handleSaveSection(data)}
              onDirtyChange={setIsSectionDirty}
            />
          )}

          {activeSection === 'payments' && (
            <PaymentsSection
              initialData={storeSettings.payments}
              version={storeSettings.version}
              isReadOnly={isReadOnly}
              isSaving={saveSectionMutation.isPending}
              onSave={(data: StorePaymentsSettings) => handleSaveSection(data)}
              onDirtyChange={setIsSectionDirty}
            />
          )}

          {activeSection === 'assistant' && (
            <AssistantSection
              initialData={storeSettings.assistant}
              version={storeSettings.version}
              isReadOnly={isReadOnly}
              isSaving={saveSectionMutation.isPending}
              onSave={(data: StoreAssistantSettings) => handleSaveSection(data)}
              onDirtyChange={setIsSectionDirty}
            />
          )}
        </div>
      </div>

      {/* Modals & Dialogs */}
      <PublishDialog
        isOpen={isPublishDialogOpen}
        onClose={() => {
          setIsPublishDialogOpen(false);
          setPublishErrors(null);
        }}
        onConfirm={handlePublish}
        isLoading={publishMutation.isPending}
        missingRequirements={publishErrors}
        onGoToRequirement={handleSelectSectionFromChecklist}
      />

      <UnpublishDialog
        isOpen={isUnpublishDialogOpen}
        onClose={() => setIsUnpublishDialogOpen(false)}
        onConfirm={handleUnpublish}
        isLoading={unpublishMutation.isPending}
      />

      <ConflictDialog
        isOpen={isConflictDialogOpen}
        onClose={() => setIsConflictDialogOpen(false)}
        onReload={() => {
          setIsConflictDialogOpen(false);
          refetchSettings();
          refetchReadiness();
          showToast('Datos actualizados desde el servidor', 'info');
        }}
      />

      {/* Unsaved changes floating guard */}
      <UnsavedChangesGuard
        isDirty={isSectionDirty}
        onDiscard={() => {
          setIsSectionDirty(false);
          refetchSettings();
          showToast('Cambios descartados', 'info');
        }}
      />
    </div>
  );
};
