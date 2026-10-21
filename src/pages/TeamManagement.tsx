import { useState } from 'react';
import { UserPlus, Lock, Sparkles, UserCheck, CheckCircle2 } from 'lucide-react';
import { Button, Card, Badge } from '../components/ui';
import { useRBAC } from '../hooks/useRBAC';
import { PlanGateModal } from '../components/PlanGateModal';
import { PlanUsageCounter } from '../components/PlanUsageCounter';

export const TeamManagement = () => {
  const { subscription, user } = useRBAC();
  const [gateModal, setGateModal] = useState<{ open: boolean; requiredPlan: string; feature: string }>({
    open: false,
    requiredPlan: 'Pro',
    feature: 'la Gestión de Múltiples Usuarios y Vendedores'
  });

  const isTrialGated = subscription.isTrialActive;
  const metrics = subscription.getUsageMetrics();

  const handleInviteClick = () => {
    setGateModal({
      open: true,
      requiredPlan: 'Pro',
      feature: 'la Invitación de Nuevos Colaboradores'
    });
  };

  return (
    <div className="space-y-6 pb-20 max-w-5xl mx-auto">
      <PlanGateModal
        isOpen={gateModal.open}
        onClose={() => setGateModal({ ...gateModal, open: false })}
        requiredPlanName={gateModal.requiredPlan}
        featureName={gateModal.feature}
      />

      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-gray-900">Equipo y Accesos</h1>
            {isTrialGated && (
              <Badge variant="neutral" className="text-[11px]">
                1 Usuario Incluido
              </Badge>
            )}
          </div>
          <p className="text-sm text-gray-500">Gestiona los accesos y miembros autorizados de tu tienda</p>
        </div>

        <Button 
          variant="primary" 
          onClick={handleInviteClick}
          className="w-full sm:w-auto"
        >
          <UserPlus size={16} /> <span>Invitar Colaborador</span>
        </Button>
      </div>

      {/* Team Seats Counter */}
      <PlanUsageCounter
        metric={metrics.users}
        icon={<UserCheck size={18} />}
        onUpgrade={handleInviteClick}
      />

      {/* Free Trial Single User Notice Banner */}
      {isTrialGated && (
        <Card className="bg-amber-50/70 border-amber-200 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="p-2 bg-amber-100 text-amber-800 rounded-xl flex-shrink-0">
              <Lock size={18} />
            </div>
            <div>
              <h3 className="font-bold text-sm text-amber-900">Límite de la Prueba Gratuita</h3>
              <p className="text-xs text-amber-700 mt-0.5">
                Tu prueba de 7 días está configurada para 1 usuario administrador (Superadmin). Para incorporar a tu equipo de ventas y supervisores, actualiza al Plan Pro.
              </p>
            </div>
          </div>
          <Button
            variant="primary"
            size="sm"
            onClick={handleInviteClick}
            className="w-full sm:w-auto !py-1.5 !px-3 text-xs whitespace-nowrap"
          >
            <Sparkles size={13} className="mr-1" /> Desbloquear Equipo
          </Button>
        </Card>
      )}

      {/* Active User Card - Superadmin Only */}
      <div className="space-y-3">
        <h2 className="text-sm font-bold text-gray-700 uppercase tracking-wider">
          Miembro Principal
        </h2>
        
        <Card className="p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-gray-100 shadow-sm">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-13 h-13 rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-bold text-lg flex-shrink-0 shadow-sm">
              {user?.name?.charAt(0) || 'S'}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-bold text-base text-gray-900 truncate">
                  {user?.name || 'Superadmin'}
                </h3>
                <Badge variant="info" className="text-[11px]">
                  Superadmin
                </Badge>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100">
                  <CheckCircle2 size={11} /> Propietario
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-1 truncate">
                {user?.email || 'admin@salepilot.com'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-gray-100 justify-between sm:justify-end">
            <div className="text-right">
              <span className="text-xs font-semibold text-gray-700 block">Acceso Completo</span>
              <span className="text-[11px] text-gray-400">Control total de la tienda</span>
            </div>
            <div className="w-8 h-8 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0">
              <UserCheck size={16} />
            </div>
          </div>
        </Card>
      </div>

      {/* Upgrade Callout for Additional Team Seats */}
      <Card className="p-6 bg-gradient-to-r from-gray-50 to-indigo-50/30 border-dashed border-gray-200 text-center sm:text-left flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="font-bold text-sm text-gray-900">¿Necesitas agregar más vendedores o agentes de soporte?</h3>
          <p className="text-xs text-gray-500 max-w-xl">
            Con el Plan Pro puedes habilitar hasta 5 agentes de atención simultáneos para responder chats de WhatsApp y gestionar pedidos.
          </p>
        </div>
        <Button 
          variant="outline" 
          onClick={handleInviteClick}
          className="w-full sm:w-auto text-xs whitespace-nowrap"
        >
          Ver Planes Disponibles
        </Button>
      </Card>
    </div>
  );
};
