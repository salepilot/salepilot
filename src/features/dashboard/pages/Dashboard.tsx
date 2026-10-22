import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import {
  TrendingUp,
  DollarSign,
  Users,
  Package,
  Download,
  Printer,
  MessageSquare,
  Bot,
  Sparkles,
  ShieldCheck,
  Activity,
  RefreshCw,
} from 'lucide-react';
import {
  Button,
  Card,
  Badge,
  TrialPopup,
  NotificationCenter,
  PlanUsageCounter,
  PaymentCheckoutModal,
  Dialog,
} from '@/shared/ui';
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

      {/* Plan Usage Modal using Native Dialog */}
      <Dialog
        isOpen={showUsageModal}
        onClose={() => setShowUsageModal(false)}
        title={
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-[var(--color-primary-light)] text-[var(--color-primary)] rounded-xl">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-lg text-[var(--color-text)]">Consumo y Límites del Plan</h3>
              <p className="text-xs text-[var(--color-text-muted)]">
                Plan Actual: <span className="font-semibold text-[var(--color-primary)]">{currentPlanConfig.name}</span>
              </p>
            </div>
          </div>
        }
      >
        <div className="space-y-5 py-2">
          <p className="text-xs text-[var(--color-text-muted)]">
            Visualiza el estado de tus recursos en tiempo real. Cuando alcances el límite de un recurso, podrás ampliar tu capacidad inmediatamente.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <PlanUsageCounter
              metric={metrics.leads}
              icon={<MessageSquare className="w-4 h-4" />}
              onUpgrade={() => { setShowUsageModal(false); setCheckoutPlan('pro'); }}
            />
            <PlanUsageCounter
              metric={metrics.bots}
              icon={<Bot className="w-4 h-4" />}
              onUpgrade={() => { setShowUsageModal(false); setCheckoutPlan('pro'); }}
            />
            <PlanUsageCounter
              metric={metrics.users}
              icon={<Users className="w-4 h-4" />}
              onUpgrade={() => { setShowUsageModal(false); setCheckoutPlan('pro'); }}
            />
            <PlanUsageCounter
              metric={metrics.odoo}
              icon={<RefreshCw className="w-4 h-4" />}
              onUpgrade={() => { setShowUsageModal(false); setCheckoutPlan('pro'); }}
            />
          </div>

          <div className="p-3.5 bg-[var(--color-surface-subtle)] rounded-xl flex items-center justify-between border border-[var(--color-border)]">
            <div>
              <p className="text-xs font-bold text-[var(--color-text)]">Herramientas de Prueba</p>
              <p className="text-[11px] text-[var(--color-text-muted)]">Simula incremento de leads o reinicia contadores</p>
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
              >
                +1 Lead
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={resetDailyUsage}
              >
                Reiniciar
              </Button>
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--color-border)] flex gap-3">
            <Button
              variant="outline"
              fullWidth
              onClick={() => setShowUsageModal(false)}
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
            >
              <Sparkles className="w-4 h-4 mr-1.5" /> Mejorar Plan
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Top Banner for Trial Status */}
      {isTrialActive && (
        <div className="bg-gradient-to-r from-indigo-900 via-indigo-800 to-[var(--color-primary)] text-white p-4 rounded-2xl shadow-md flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-white/10 rounded-xl">
              <Activity className="text-amber-300 animate-pulse w-5 h-5" />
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
          <h1 className="text-2xl font-bold text-[var(--color-text)]">Panel de Control</h1>
          <p className="text-sm text-[var(--color-text-muted)]">Métricas comerciales y rendimiento de tus bots en tiempo real</p>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
          <Button variant="outline" size="sm" onClick={exportCSV}>
            <Download className="w-4 h-4 mr-1.5" /> Exportar CSV
          </Button>
          <Button variant="outline" size="sm" onClick={exportPDF}>
            <Printer className="w-4 h-4 mr-1.5" /> Imprimir / PDF
          </Button>
          <NotificationCenter />
        </div>
      </div>

      {/* Key Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider mb-1">Ventas del Mes</p>
            <h3 className="text-2xl font-bold text-[var(--color-text)]">$12,450</h3>
            <span className="text-xs font-medium text-[var(--color-success)] flex items-center gap-1 mt-1">
              <TrendingUp className="w-3.5 h-3.5" /> +18.4% vs mes anterior
            </span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[var(--color-success-bg)] text-[var(--color-success)] flex items-center justify-center font-bold">
            <DollarSign className="w-6 h-6" />
          </div>
        </Card>

        <Card className="p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider mb-1">Leads Capturados Hoy</p>
            <h3 className="text-2xl font-bold text-[var(--color-text)]">{metrics.leads.current} <span className="text-xs text-[var(--color-text-subtle)] font-normal">/ {metrics.leads.max} max</span></h3>
            <span className="text-xs font-medium text-[var(--color-primary)] flex items-center gap-1 mt-1">
              <Users className="w-3.5 h-3.5" /> {metrics.leads.remaining} disponibles hoy
            </span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[var(--color-primary-light)] text-[var(--color-primary)] flex items-center justify-center font-bold">
            <Users className="w-6 h-6" />
          </div>
        </Card>

        <Card className="p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider mb-1">Conversión de Bot</p>
            <h3 className="text-2xl font-bold text-[var(--color-text)]">42.8%</h3>
            <span className="text-xs font-medium text-[var(--color-success)] flex items-center gap-1 mt-1">
              <TrendingUp className="w-3.5 h-3.5" /> +4.2% esta semana
            </span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[var(--color-warning-bg)] text-[var(--color-warning)] flex items-center justify-center font-bold">
            <Bot className="w-6 h-6" />
          </div>
        </Card>

        <Card className="p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider mb-1">Productos Activos</p>
            <h3 className="text-2xl font-bold text-[var(--color-text)]">24</h3>
            <span className="text-xs font-medium text-[var(--color-text-muted)] flex items-center gap-1 mt-1">
              <Package className="w-3.5 h-3.5" /> Sincronizado con Odoo
            </span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-purple-50 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 flex items-center justify-center font-bold">
            <Package className="w-6 h-6" />
          </div>
        </Card>
      </div>

      {/* Analytics Chart & Activity Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 p-6 flex flex-col justify-between">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h3 className="font-bold text-[var(--color-text)] text-base">Embudo de Conversión de Leads</h3>
              <p className="text-xs text-[var(--color-text-muted)]">Distribución de prospectos por etapa en WhatsApp e Instagram</p>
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
                    <Cell key={`cell-${index}`} fill={index % 2 === 0 ? 'var(--color-primary)' : 'var(--color-primary-hover)'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-6 flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-[var(--color-text)] text-base">Actividad Reciente IA</h3>
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--color-success)] animate-ping" />
            </div>
            <p className="text-xs text-[var(--color-text-muted)] mb-6">Interacciones autónomas recientes de los agentes.</p>

            <div className="space-y-4">
              <div className="flex items-start gap-3 pb-3 border-b border-[var(--color-border-subtle)]">
                <div className="w-9 h-9 rounded-xl bg-[var(--color-primary-light)] text-[var(--color-primary)] flex items-center justify-center shrink-0">
                  <Bot className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0 text-xs">
                  <p className="font-semibold text-[var(--color-text)] truncate">Ana García - WhatsApp</p>
                  <p className="text-[var(--color-text-muted)] truncate">Bot envió cotización Plan Pro</p>
                  <span className="text-[10px] text-[var(--color-text-subtle)]">Hace 2 minutos</span>
                </div>
              </div>

              <div className="flex items-start gap-3 pb-3 border-b border-[var(--color-border-subtle)]">
                <div className="w-9 h-9 rounded-xl bg-[var(--color-success-bg)] text-[var(--color-success)] flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0 text-xs">
                  <p className="font-semibold text-[var(--color-text)] truncate">Juan Pérez - Instagram</p>
                  <p className="text-[var(--color-text-muted)] truncate">Lead calificado automáticamente</p>
                  <span className="text-[10px] text-[var(--color-text-subtle)]">Hace 15 minutos</span>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-[var(--color-warning-bg)] text-[var(--color-warning)] flex items-center justify-center shrink-0">
                  <RefreshCw className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0 text-xs">
                  <p className="font-semibold text-[var(--color-text)] truncate">Sincronización Odoo ERP</p>
                  <p className="text-[var(--color-text-muted)] truncate">24 productos actualizados</p>
                  <span className="text-[10px] text-[var(--color-text-subtle)]">Hace 1 hora</span>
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
