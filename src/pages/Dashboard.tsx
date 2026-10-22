import { TrialPopup } from '../components/TrialPopup';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { NotificationCenter } from '../components/NotificationCenter';
import { TrendingUp, DollarSign, Users, Package, Download, Printer, MessageSquare, Bot, Sparkles, ShieldCheck, X, Activity, RefreshCw } from 'lucide-react';
import { Button, Card, Badge } from '../components/ui';
import { PlanUsageCounter } from '../components/PlanUsageCounter';
import { PaymentCheckoutModal } from '../components/PaymentCheckoutModal';
import { useDashboardMetrics } from '../hooks/useDashboardMetrics';

export const Dashboard = () => {
  const {
    showTrial,
    setShowTrial,
    showUsageModal,
    setShowUsageModal,
    checkoutPlan,
    setCheckoutPlan,
    metrics,
    isTrialActive,
    currentPlanConfig,
    funnelData,
    incrementLeads,
    resetDailyUsage,
    exportCSV,
    exportPDF,
  } = useDashboardMetrics();

  return (
    <div className="space-y-6 pb-24">
      <TrialPopup isOpen={showTrial} onClose={() => setShowTrial(false)} />

      {checkoutPlan && (
        <PaymentCheckoutModal
          isOpen={!!checkoutPlan}
          onClose={() => setCheckoutPlan(null)}
          targetPlan={checkoutPlan}
        />
      )}

      {/* Plan Usage Modal (Mobile First Standard SaaS Modal) */}
      {showUsageModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={() => setShowUsageModal(false)}>
          <div 
            className="bg-white w-full sm:max-w-xl rounded-t-3xl sm:rounded-2xl p-6 space-y-5 shadow-2xl animate-in fade-in slide-in-from-bottom duration-200 max-h-[90vh] overflow-y-auto"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-indigo-50 text-primary rounded-xl">
                  <ShieldCheck size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-lg text-gray-900">Consumo y Límites del Plan</h3>
                  <p className="text-xs text-gray-500">Plan Actual: <span className="font-semibold text-primary">{currentPlanConfig.name}</span></p>
                </div>
              </div>
              <button 
                onClick={() => setShowUsageModal(false)}
                className="p-1.5 rounded-full hover:bg-gray-100 text-gray-500 transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4">
              <p className="text-xs text-gray-600">
                Visualiza el estado de tus recursos en tiempo real. Cuando alcances el límite de un recurso, podrás ampliar tu capacidad inmediatamente.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <PlanUsageCounter
                  metric={metrics.leads}
                  icon={<MessageSquare size={16} />}
                  onUpgrade={() => { setShowUsageModal(false); setCheckoutPlan('pro'); }}
                />
                <PlanUsageCounter
                  metric={metrics.bots}
                  icon={<Bot size={16} />}
                  onUpgrade={() => { setShowUsageModal(false); setCheckoutPlan('pro'); }}
                />
                <PlanUsageCounter
                  metric={metrics.users}
                  icon={<Users size={16} />}
                  onUpgrade={() => { setShowUsageModal(false); setCheckoutPlan('pro'); }}
                />
                <PlanUsageCounter
                  metric={metrics.odoo}
                  icon={<RefreshCw size={16} />}
                  onUpgrade={() => { setShowUsageModal(false); setCheckoutPlan('pro'); }}
                />
              </div>

              {/* Simulation Testing Toolbar */}
              <div className="p-3.5 bg-gray-50 rounded-xl flex items-center justify-between border border-gray-200">
                <div>
                  <p className="text-xs font-bold text-gray-800">Herramientas de Prueba</p>
                  <p className="text-[11px] text-gray-500">Simula incremento de leads o reinicia contadores</p>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const added = incrementLeads();
                      if (!added) {
                        setShowUsageModal(false);
                        setCheckoutPlan('pro');
                      }
                    }}
                    className="!py-1.5 !px-3 text-xs"
                  >
                    +1 Lead
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={resetDailyUsage}
                    className="!py-1.5 !px-3 text-xs text-gray-600"
                  >
                    Reiniciar
                  </Button>
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-gray-100 flex gap-3">
              <Button
                variant="outline"
                fullWidth
                onClick={() => setShowUsageModal(false)}
                className="!py-2.5 text-xs"
              >
                Cerrar
              </Button>
              <Button
                variant="primary"
                fullWidth
                onClick={() => {
                  setShowUsageModal(false);
                  setCheckoutPlan('pro');
                }}
                className="!py-2.5 text-xs"
              >
                <Sparkles size={14} className="mr-1.5" /> Mejorar Plan
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Top Banner for Trial Status */}
      {isTrialActive && (
        <div className="bg-gradient-to-r from-indigo-900 via-indigo-800 to-primary text-white p-4 rounded-2xl shadow-md flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-white/10 rounded-xl">
              <Activity className="text-amber-300 animate-pulse" size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-bold text-sm sm:text-base">Prueba Gratuita Pro Activa</h2>
                <Badge variant="warning" className="bg-amber-400 text-amber-950">
                  {metrics.trial.daysRemaining} días restantes
                </Badge>
              </div>
              <p className="text-xs text-indigo-200">
                Disfruta de todas las funciones Pro sin restricciones. Tienes {metrics.leads.remaining} leads disponibles hoy.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Button 
              size="sm" 
              variant="outline" 
              onClick={() => setShowUsageModal(true)}
              className="bg-white/10 text-white border-white/20 hover:bg-white/20 flex-1 sm:flex-none text-xs"
            >
              Ver Consumo
            </Button>
            <Button 
              size="sm" 
              onClick={() => setCheckoutPlan('pro')} 
              className="bg-amber-400 text-amber-950 hover:bg-amber-300 flex-1 sm:flex-none text-xs font-bold"
            >
              Elegir Plan Pro
            </Button>
          </div>
        </div>
      )}

      {/* Header & Quick Action Toolbar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Panel de Control</h1>
          <p className="text-sm text-gray-500">Métricas comerciales y rendimiento de tus bots en tiempo real</p>
        </div>
        
        <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
          <Button variant="outline" size="sm" onClick={exportCSV} className="flex items-center gap-1.5">
            <Download size={15} /> Exportar CSV
          </Button>
          <Button variant="outline" size="sm" onClick={exportPDF} className="flex items-center gap-1.5">
            <Printer size={15} /> Imprimir / PDF
          </Button>
          <NotificationCenter />
        </div>
      </div>

      {/* Key Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Ventas del Mes</p>
            <h3 className="text-2xl font-bold text-gray-900">$12,450</h3>
            <span className="text-xs font-medium text-emerald-600 flex items-center gap-1 mt-1">
              <TrendingUp size={13} /> +18.4% vs mes anterior
            </span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
            <DollarSign size={24} />
          </div>
        </Card>

        <Card className="p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Leads Capturados Hoy</p>
            <h3 className="text-2xl font-bold text-gray-900">{metrics.leads.current} <span className="text-xs text-gray-400 font-normal">/ {metrics.leads.max} max</span></h3>
            <span className="text-xs font-medium text-indigo-600 flex items-center gap-1 mt-1">
              <Users size={13} /> {metrics.leads.remaining} disponibles hoy
            </span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-primary flex items-center justify-center font-bold">
            <Users size={24} />
          </div>
        </Card>

        <Card className="p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Conversión de Bot</p>
            <h3 className="text-2xl font-bold text-gray-900">42.8%</h3>
            <span className="text-xs font-medium text-emerald-600 flex items-center gap-1 mt-1">
              <TrendingUp size={13} /> +4.2% esta semana
            </span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
            <Bot size={24} />
          </div>
        </Card>

        <Card className="p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Productos Activos</p>
            <h3 className="text-2xl font-bold text-gray-900">24</h3>
            <span className="text-xs font-medium text-gray-500 flex items-center gap-1 mt-1">
              <Package size={13} /> Sincronizado con Odoo
            </span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center font-bold">
            <Package size={24} />
          </div>
        </Card>
      </div>

      {/* Analytics Chart & Activity Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 p-6 flex flex-col justify-between">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h3 className="font-bold text-gray-900 text-base">Embudo de Conversión de Leads</h3>
              <p className="text-xs text-gray-500">Distribución de prospectos por etapa en WhatsApp e Instagram</p>
            </div>
            <Badge variant="info">Últimos 30 días</Badge>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={funnelData}>
                <XAxis dataKey="name" stroke="#9ca3af" fontSize={12} tickLine={false} />
                <YAxis stroke="#9ca3af" fontSize={12} tickLine={false} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#1e1b4b', borderRadius: '12px', border: 'none', color: '#fff' }}
                  itemStyle={{ color: '#fff' }}
                />
                <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                  {funnelData.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={index % 2 === 0 ? '#4f46e5' : '#818cf8'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-6 flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-gray-900 text-base">Actividad Reciente IA</h3>
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
            </div>
            <p className="text-xs text-gray-500 mb-6">Interacciones autónomas recientes de los agentes.</p>

            <div className="space-y-4">
              <div className="flex items-start gap-3 pb-3 border-b border-gray-50">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 text-primary flex items-center justify-center shrink-0">
                  <Bot size={18} />
                </div>
                <div className="flex-1 min-w-0 text-xs">
                  <p className="font-semibold text-gray-900 truncate">Ana García - WhatsApp</p>
                  <p className="text-gray-500 truncate">Bot envió cotización Plan Pro</p>
                  <span className="text-[10px] text-gray-400">Hace 2 minutos</span>
                </div>
              </div>

              <div className="flex items-start gap-3 pb-3 border-b border-gray-50">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                  <Sparkles size={18} />
                </div>
                <div className="flex-1 min-w-0 text-xs">
                  <p className="font-semibold text-gray-900 truncate">Juan Pérez - Instagram</p>
                  <p className="text-gray-500 truncate">Lead calificado automáticamente</p>
                  <span className="text-[10px] text-gray-400">Hace 15 minutos</span>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                  <RefreshCw size={18} />
                </div>
                <div className="flex-1 min-w-0 text-xs">
                  <p className="font-semibold text-gray-900 truncate">Sincronización Odoo ERP</p>
                  <p className="text-gray-500 truncate">24 productos actualizados</p>
                  <span className="text-[10px] text-gray-400">Hace 1 hora</span>
                </div>
              </div>
            </div>
          </div>

          <Button 
            variant="outline" 
            fullWidth 
            onClick={() => setShowUsageModal(true)}
            className="mt-6 text-xs"
          >
            Ver Límites y Consumo
          </Button>
        </Card>
      </div>
    </div>
  );
};
