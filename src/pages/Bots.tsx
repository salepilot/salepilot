import { useState } from 'react';
import { Button, Card, Badge } from '../components/ui';
import { Bot as BotIcon, ExternalLink, BarChart3, Plus, Lock, MessageSquare } from 'lucide-react';
import { useRBAC } from '../hooks/useRBAC';
import { PlanGateModal } from '../components/PlanGateModal';
import { PlanUsageCounter } from '../components/PlanUsageCounter';

export const Bots = () => {
  const { role, subscription, checkPermission } = useRBAC();
  const [connecting, setConnecting] = useState(false);
  const [gateModal, setGateModal] = useState<{ open: boolean; requiredPlan: string; feature: string }>({
    open: false,
    requiredPlan: 'Pro',
    feature: 'Múltiples Bots y Canales'
  });

  const channels = [
    { id: '1', name: 'WhatsApp Ventas', channel: 'WhatsApp', status: 'connected', messages: 1240, conversions: 85 },
    { id: '2', name: 'Instagram Store', channel: 'Instagram', status: 'disconnected', messages: 0, conversions: 0 },
  ];

  const handleConnect = () => {
    const perm = checkPermission('manage_bots');
    if (!perm.allowed) {
      alert(perm.reason || 'El rol actual no puede conectar nuevos canales.');
      return;
    }

    // In free trial: only 1 bot of WhatsApp is allowed
    if (subscription.isTrialActive && channels.filter(c => c.status === 'connected').length >= 1) {
      setGateModal({
        open: true,
        requiredPlan: 'Pro',
        feature: 'la Conexión de más de 1 Bot de WhatsApp'
      });
      return;
    }

    if (!subscription.isTrialActive && subscription.plan === 'starter' && channels.length >= 1) {
      setGateModal({
        open: true,
        requiredPlan: 'Pro',
        feature: 'la Conexión de Múltiples Bots'
      });
      return;
    }

    setConnecting(true);
    setTimeout(() => {
      setConnecting(false);
      alert('Canal conectado exitosamente');
    }, 1000);
  };

  const handleConfigureChannel = (channelName: string) => {
    if (subscription.isTrialActive && channelName !== 'WhatsApp') {
      setGateModal({
        open: true,
        requiredPlan: 'Pro',
        feature: `el Canal de ${channelName} (La prueba gratuita incluye únicamente WhatsApp)`
      });
      return;
    }
  };

  const canManage = checkPermission('manage_bots').allowed;
  const metrics = subscription.getUsageMetrics();

  return (
    <div className="space-y-6 pb-20">
      <PlanGateModal
        isOpen={gateModal.open}
        onClose={() => setGateModal({ ...gateModal, open: false })}
        requiredPlanName={gateModal.requiredPlan}
        featureName={gateModal.feature}
      />

      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold">Gestión de Canales</h1>
            {subscription.isTrialActive && (
              <Badge variant="success" className="flex items-center gap-1 text-[11px]">
                <MessageSquare size={12} /> WhatsApp Habilitado (1 Bot)
              </Badge>
            )}
            {role === 'viewer' && (
              <Badge variant="warning" className="flex items-center gap-1 text-[11px]">
                <Lock size={12} /> Solo Lectura
              </Badge>
            )}
          </div>
          <p className="text-sm text-gray-500">
            {subscription.isTrialActive
              ? 'Prueba Gratuita: 1 Bot de WhatsApp incluido (sin costo adicional)'
              : `Capacidad de tu plan: ${subscription.currentPlanConfig.maxBots} bot(s)`}
          </p>
        </div>

        {canManage && (
          <Button 
            variant="primary" 
            isLoading={connecting} 
            onClick={handleConnect}
            className="w-full sm:w-auto"
          >
            <Plus size={16} /> <span>Conectar Canal</span>
          </Button>
        )}
      </div>

      {/* Plan Resource Counter for Bots */}
      <PlanUsageCounter
        metric={metrics.bots}
        icon={<BotIcon size={18} />}
        onUpgrade={() => setGateModal({
          open: true,
          requiredPlan: 'Pro',
          feature: 'la Conexión de Bots y Canales Adicionales'
        })}
      />
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {channels.map(bot => {
          const isTrialLocked = subscription.isTrialActive && bot.channel !== 'WhatsApp';

          return (
            <Card key={bot.id} className={`space-y-4 ${isTrialLocked ? 'opacity-85 bg-gray-50/50' : ''}`}>
              <div className="flex justify-between items-start">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-50 text-primary flex items-center justify-center font-bold">
                    <BotIcon size={20} />
                  </div>
                  <div>
                    <h3 className="font-bold text-base text-gray-900">{bot.name}</h3>
                    <p className="text-xs text-gray-500">Canal: {bot.channel}</p>
                  </div>
                </div>
                {isTrialLocked ? (
                  <Badge variant="neutral" className="text-[10px]">Plan Pro</Badge>
                ) : (
                  <Badge variant={bot.status === 'connected' ? 'success' : 'danger'}>
                    {bot.status === 'connected' ? 'Conectado' : 'Desconectado'}
                  </Badge>
                )}
              </div>
              
              <div className="flex gap-6 text-sm text-gray-600 bg-gray-50 p-3 rounded-xl">
                  <div>
                    <p className="text-xs text-gray-400 font-semibold uppercase">Mensajes</p>
                    <p className="font-bold text-gray-900 text-base">{bot.messages.toLocaleString()}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400 font-semibold uppercase">Conversiones</p>
                    <p className="font-bold text-gray-900 text-base">{bot.conversions}</p>
                  </div>
              </div>

              <div className="flex gap-2 pt-2">
                  {role === 'admin' ? (
                    isTrialLocked ? (
                      <Button 
                        variant="secondary" 
                        onClick={() => handleConfigureChannel(bot.channel)}
                        className="flex-1 !py-2.5 text-xs text-gray-600"
                      >
                        <Lock size={13} className="mr-1" /> Desbloquear
                      </Button>
                    ) : (
                      <a href="/bots/config" className="flex-1">
                        <Button variant="secondary" className="w-full !py-2.5 text-xs">
                          <ExternalLink size={14} /> <span>Configurar</span>
                        </Button>
                      </a>
                    )
                  ) : (
                    <Button variant="secondary" disabled className="flex-1 !py-2.5 text-xs">
                      Solo Admin
                    </Button>
                  )}
                  <Button variant="secondary" className="flex-1 !py-2.5 text-xs">
                    <BarChart3 size={14} /> <span>Ver Reporte</span>
                  </Button>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
};
