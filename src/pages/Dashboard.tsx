import { useState } from 'react';
import { TrialPopup } from '../components/TrialPopup';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { NotificationCenter } from '../components/NotificationCenter';
import Papa from 'papaparse';
import { TrendingUp, DollarSign, Users, Package, Download, Printer, MessageSquare, Bot, Sparkles, ShieldCheck } from 'lucide-react';
import { Button, Card, Badge } from '../components/ui';
import { useSubscription } from '../context/SubscriptionContext';
import { PlanUsageCounter } from '../components/PlanUsageCounter';
import { PaymentCheckoutModal } from '../components/PaymentCheckoutModal';
import { SubscriptionPlan } from '../types/api';

export const Dashboard = () => {
  const [showTrial, setShowTrial] = useState(true);
  const [checkoutPlan, setCheckoutPlan] = useState<SubscriptionPlan | null>(null);
  const { getUsageMetrics, isTrialActive, currentPlanConfig, incrementLeads } = useSubscription();
  const metrics = getUsageMetrics();

  const data = [
      { name: 'Contacto', value: 400 },
      { name: 'Interesado', value: 300 },
      { name: 'Negociación', value: 200 },
      { name: 'Cerrado', value: 100 }
  ];

  const exportCSV = () => {
      const csv = Papa.unparse(data);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.setAttribute('download', 'sales_funnel_report.csv');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
  };

  const exportPDF = () => {
      window.print();
  };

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
      
      {/* Mobile-First Header & Export Actions */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold text-gray-900">Panel Principal</h1>
                <Badge variant={isTrialActive ? 'success' : 'info'} className="text-[11px]">
                  {isTrialActive ? 'Prueba Activa' : `Plan ${currentPlanConfig.name}`}
                </Badge>
              </div>
              <p className="text-sm text-gray-500">Resumen operativo de ventas y consumo del plan</p>
          </div>
          <div className="flex gap-2 w-full sm:w-auto">
              <Button 
                variant="outline"
                onClick={exportCSV} 
                className="flex-1 sm:flex-none !py-2.5 !px-3.5"
              >
                  <Download size={16} className="mr-1.5" /> CSV
              </Button>
              <Button 
                variant="primary"
                onClick={exportPDF} 
                className="flex-1 sm:flex-none !py-2.5 !px-3.5"
              >
                  <Printer size={16} className="mr-1.5" /> PDF
              </Button>
          </div>
      </div>

      {/* Plan Resource Usage Counters (Compact Mobile-First Grid) */}
      <Card className="p-4 sm:p-5 space-y-3 bg-gradient-to-r from-gray-50/80 via-white to-indigo-50/20 border-gray-100 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
              <ShieldCheck size={16} className="text-primary" />
              <span>Estado y Consumo de tu Plan</span>
            </h3>
            <p className="text-xs text-gray-500">
              Contadores en tiempo real de tus límites asignados.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                const added = incrementLeads();
                if (!added) setCheckoutPlan('pro');
              }}
              className="text-[11px] text-primary font-semibold hover:underline bg-indigo-50 px-2.5 py-1 rounded-lg"
            >
              +1 Lead (Test)
            </button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCheckoutPlan('pro')}
              className="!py-1 !px-2.5 text-xs text-primary border-primary/30"
            >
              <Sparkles size={12} className="mr-1" /> Mejorar Plan
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <PlanUsageCounter
            metric={metrics.leads}
            icon={<MessageSquare size={14} />}
            compact={true}
            onUpgrade={() => setCheckoutPlan('pro')}
          />
          <PlanUsageCounter
            metric={metrics.bots}
            icon={<Bot size={14} />}
            compact={true}
            onUpgrade={() => setCheckoutPlan('pro')}
          />
          <PlanUsageCounter
            metric={metrics.users}
            icon={<Users size={14} />}
            compact={true}
            onUpgrade={() => setCheckoutPlan('pro')}
          />
        </div>
      </Card>

      {/* Mobile-First KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-green-50 text-green-600 flex items-center justify-center flex-shrink-0">
            <DollarSign size={24} />
          </div>
          <div>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Ventas Diarias</p>
            <p className="text-xl font-extrabold text-gray-900 mt-0.5">$12,450</p>
            <span className="text-[11px] text-green-600 font-semibold flex items-center gap-0.5 mt-1">
              <TrendingUp size={12} /> +14.2% vs ayer
            </span>
          </div>
        </Card>

        <Card className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-indigo-50 text-primary flex items-center justify-center flex-shrink-0">
            <Users size={24} />
          </div>
          <div>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Conversión</p>
            <p className="text-xl font-extrabold text-gray-900 mt-0.5">12.5%</p>
            <span className="text-[11px] text-primary font-semibold flex items-center gap-0.5 mt-1">
              <TrendingUp size={12} /> Óptimo
            </span>
          </div>
        </Card>

        <Card className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center flex-shrink-0">
            <Package size={24} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Top Producto</p>
            <p className="text-base font-bold text-gray-900 mt-0.5 truncate">Suscripción Pro</p>
            <span className="text-[11px] text-purple-600 font-semibold block mt-1">
              85 ventas este mes
            </span>
          </div>
        </Card>
      </div>

      {/* Mobile-First Widgets Stack */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <NotificationCenter />
        
        <Card className="flex flex-col justify-between">
            <h2 className="text-base font-bold text-gray-900 mb-4">Embudo de Conversión</h2>
            <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data} layout="vertical" margin={{ left: -10, right: 10, top: 0, bottom: 0 }}>
                        <XAxis type="number" hide />
                        <YAxis dataKey="name" type="category" width={90} tick={{ fontSize: 12 }} />
                        <Tooltip />
                        <Bar dataKey="value" fill="#4F46E5" radius={[0, 8, 8, 0]}>
                            {data.map((_, index) => <Cell key={`cell-${index}`} fill={index === 3 ? '#10B981' : '#4F46E5'} />)}
                        </Bar>
                    </BarChart>
                </ResponsiveContainer>
            </div>
        </Card>
      </div>
    </div>
  );
};
